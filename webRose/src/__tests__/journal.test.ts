import { expect, it } from 'vitest';
import { appendEntry, readEntries, brief } from '../app/journal';
it('persists field entries only for their project and cites their source', () => {
  const note = { type: 'campo', title: 'Nivel 2', body: 'Listo', progress: 60 } as const;
  appendEntry('abc', note);
  expect(readEntries('xyz')).toEqual([]);
  const entries = readEntries('abc');
  expect(entries[0]).toMatchObject(note);
  const replies = brief({ id: 'abc', name: 'Sur', activities: [], issues: [] }, entries);
  expect(replies.find((r) => r.link.href === '/campo')?.text).toContain('Nivel 2');
});
