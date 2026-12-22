import { reconcile, type Replica } from '../replica-cache';
import { it, expect, vi, afterEach } from 'vitest';
import { enqueue, exchange } from '../use-projects';
const headers = { 'x-duspine': 'continuity-v1' };
const project = { id: 'p', name: 'Obra', tasks: [], reports: [], documents: [] };
afterEach(() => {
  vi.unstubAllGlobals();
});
it('uploads pending changes on an unchanged revision and pulls remote work after acknowledgement', async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({ revision: 8, projects: [{ project, version: 4 }] }, { headers }),
    )
    .mockResolvedValueOnce(new Response(null, { status: 204, headers }))
    .mockResolvedValueOnce(Response.json({ version: 5 }, { headers }))
    .mockResolvedValueOnce(
      Response.json(
        { revision: 10, projects: [{ project: { ...project, name: 'Otra' }, version: 6 }] },
        { headers },
      ),
    );
  vi.stubGlobal('fetch', fetch);
  const pulled = await exchange({ projects: [], pending: [] });
  const local = enqueue(pulled!, { ...project, name: 'Nueva' }, true);
  const written = await exchange(local);
  expect(fetch.mock.calls[1]![0]).toBe('/dev-sync?since=8');
  expect(fetch.mock.calls[2]![1].method).toBe('POST');
  expect(written?.pending).toHaveLength(0);
  expect(written?.projects[0]?.version).toBe(5);
  expect((await exchange(written!))?.projects[0]?.project.name).toBe('Otra');
});
it('leaves the original pending operation available after a version conflict', async () => {
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValueOnce(Response.json({ revision: 2, projects: [] }, { headers }))
      .mockResolvedValueOnce(new Response(null, { status: 409, headers })),
  );
  const pending = enqueue({ projects: [], pending: [] }, project, true);
  expect(await exchange(pending)).toBeNull();
  expect(pending.pending).toHaveLength(1);
});

it('keeps unchanged snapshots by identity and restores server order without stale projects', async () => {
  const local = { version: 1, project };
  const stale = { version: 1, project: { ...project, id: 'stale' } };
  const next = { version: 3, project: { ...project, id: 'new' } };
  const response = (order: string[]) =>
    Response.json(
      { revision: 4, projects: [next], unchanged: ['p'], order },
      { headers: { ...headers, 'x-duspine-session': 'local' } },
    );
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(response(['new', 'p']))
    .mockResolvedValueOnce(response(['missing', 'p']));
  vi.stubGlobal('fetch', fetch);
  const state = { projects: [local, stale], pending: [], session: 'local' };
  const result = await exchange(state);
  expect(result?.projects).toEqual([next, local]);
  expect(result?.projects[1]).toBe(local);
  expect(fetch.mock.calls[0]![1].headers['x-duspine-session']).toBe('local');
  await expect(exchange(state)).rejects.toThrow('Missing project');
});

it('keeps a rejected edit locally across pulls without blocking other works or retrying invalid data', async () => {
  const other = { ...project, id: 'other', name: 'Sur' };
  const first = enqueue(
    { projects: [{ project, version: 3 }], pending: [] },
    { ...project, name: 'Norte' },
    true,
  );
  const get = () => new Response(null, { status: 204, headers });
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(get())
    .mockResolvedValueOnce(new Response(null, { status: 400, headers }))
    .mockResolvedValueOnce(get())
    .mockResolvedValueOnce(Response.json({ version: 1 }, { headers }))
    .mockResolvedValueOnce(
      Response.json(
        {
          revision: 4,
          projects: [
            { project, version: 4 },
            { project: other, version: 1 },
          ],
        },
        { headers },
      ),
    );
  vi.stubGlobal('fetch', fetch);
  const held = await exchange(enqueue(first, other, true));
  expect(held?.pending.map((c) => c.project.id)).toEqual(['other']);
  const sent = await exchange(held!);
  const refreshed = await exchange(sent!);
  expect(fetch).toHaveBeenCalledTimes(5);
  expect(refreshed?.projects[0]).toMatchObject({ version: 3, project: { name: 'Norte' } });
  expect(refreshed?.rejected).toEqual(['p']);
  const corrected = enqueue(refreshed!, { ...project, name: 'Prado Norte' }, true);
  expect(corrected.pending[0]!.base).toBe(3);
  expect(corrected.rejected).toEqual([]);
});

it('rebases only confirmed invalid snapshots and preserves uncertain changes', async () => {
  const first = enqueue({ projects: [], pending: [] }, project, true);
  const second = enqueue(first, { ...project, name: 'Avance' }, true);
  const get = () => new Response(null, { status: 204, headers });
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValueOnce(get())
      .mockResolvedValueOnce(new Response(null, { status: 400 }))
      .mockResolvedValueOnce(get())
      .mockResolvedValueOnce(new Response(null, { status: 400, headers })),
  );
  await expect(exchange(second)).rejects.toThrow();
  expect(second.pending).toHaveLength(2);
  const next = await exchange(second);
  expect(next?.pending).toEqual([{ ...second.pending[1], base: 0 }]);
  expect(next?.rejected).toBeUndefined();
});

it.each([true, false])('preserves both same-project edits across tabs (paired %s)', (paired) => {
  const original: Replica = { projects: [{ version: 3, project }], pending: [] };
  const a = enqueue(original, { ...project, name: 'Inés' }, paired);
  const b = enqueue(original, { ...project, name: 'Laura' }, paired);
  const recovered = reconcile(a, original, b, paired);
  expect(recovered.projects[0]?.project.name).toBe('Laura');
  expect(recovered.recoveries?.map((r) => r.project.name)).toEqual(['Inés']);
  expect(recovered.pending).toEqual(b.pending);
  const next = enqueue(b, { ...project, name: 'Laura 2' }, paired);
  expect(reconcile(recovered, b, next, paired).recoveries).toEqual(recovered.recoveries);
});
it.each([true, false])(
  'keeps independent project edits without creating extra copies (paired %s)',
  (paired) => {
    const other = { ...project, id: 'q' };
    const initial: Replica = {
      projects: [
        { version: 2, project },
        { version: 1, project: other },
      ],
      pending: [],
    };
    const first = enqueue(initial, { ...project, name: 'Norte' }, paired);
    const last = enqueue(initial, { ...other, name: 'Sur' }, paired);
    const merged = reconcile(first, initial, last, paired);
    expect(merged.projects.map((s) => s.project.name).sort()).toEqual(['Norte', 'Sur']);
    expect(merged.pending).toEqual([...last.pending, ...first.pending]);
    expect(merged.recoveries).toHaveLength(0);
  },
);
it('keeps an offline update during a background refresh, including after a confirmed rejection', () => {
  const base: Replica = { projects: [{ version: 3, project }], pending: [] };
  const a = enqueue(base, { ...project, name: 'Offline' }, true);
  const fresh: Replica = {
    projects: [{ version: 4, project: { ...project, name: 'Online' } }],
    pending: [],
  };
  const next = reconcile(a, base, fresh, true);
  expect(next.projects).toEqual(a.projects);
  expect(next.pending).toEqual(a.pending);
  const rejected = reconcile({ ...a, pending: [], rejected: ['p'] }, base, fresh, true);
  expect(rejected.rejected).toEqual(['p']);
  expect(rejected.projects).toEqual(a.projects);
  expect(rejected.pending).toEqual([]);
});
