import {
  createProject,
  initial,
  changeTask,
  finish,
  attach,
  decode,
} from '@/shared/workspace/model';
import { fileChange, indexFiles, matches, previous, allFilters } from '@/shared/workspace/library';
const s = createProject(initial, 'Torre', 'Colado');
const photo = { name: 'armado.jpg', uri: 'file:///a', image: true };
it('finds an annotated report in place without creating documents or exposing reader writes', () => {
  const saved = finish(changeTask(s, { mode: 'Evidencia', files: [photo], owner: 'Ana' }));
  const note = { title: 'Interior', note: 'Junta norte', tags: 'estructura' };
  const reader = { ...saved, actor: 1, role: 'reader' as const };
  expect(fileChange(reader, photo.uri, 'Sur', note)).toBe(reader);
  const p = decode(JSON.stringify(fileChange(saved, photo.uri, 'Sur', note))).projects[0]!;
  const [item] = indexFiles(p);
  expect(item!.terms).toContain('junta norte');
  expect(matches(item!, { ...allFilters, activity: 'Colado', owner: 'Ana', kind: 'Fotos' })).toBe(
    true,
  );
  expect(item!.report).toBe(p.reports[0]);
  expect(item!.file.uri).toBe(photo.uri);
  expect(p.documents).toHaveLength(0);
});
it('moves all revisions together and rejects merging unrelated document series', () => {
  const first = attach(s, photo, 'project')(s);
  const second = attach(first, { ...photo, uri: 'file:///b' }, 'project')(first);
  const saved = fileChange(second, photo.uri, 'Nivel 1');
  const p = saved.projects[0]!;
  expect(previous(p, p.documents[0]!)?.uri).toBe(photo.uri);
  expect(p.documents.map((d) => d.folder)).toEqual(['Nivel 1', 'Nivel 1']);
  const newer = attach(saved, { ...photo, uri: 'file:///c' }, 'project')(saved);
  expect(fileChange(newer, photo.uri, '')).toBe(newer);
});
