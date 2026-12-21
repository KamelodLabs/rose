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
