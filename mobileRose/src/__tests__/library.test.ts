import {
  createProject,
  initial,
  changeTask,
  finish,
  attach,
  decode,
} from '@/shared/workspace/model';
import {
  compareBytes,
  fileResults,
  fileTerms,
  fileChange,
  indexFiles,
  matches,
  previous,
  allFilters,
} from '@/shared/workspace/library';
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

it('finds files by activity and accent insensitive folder and filters PDFs', () => {
  const base = s.projects[0]!;
  const pdf = {
    ...photo,
    name: 'Norte.pdf',
    uri: 'file:///b',
    image: false,
    folder: 'Cimentación',
    taskId: 'task-001',
  };
  const project = {
    ...base,
    tasks: [{ ...base.tasks[0]!, activityId: 'task-001' }],
    documents: [pdf, { ...pdf, taskId: 'task-002', uri: 'file:///c' }],
  };
  const q = fileTerms('Busca PDF de cimentacion en Colado', 'Colado');
  expect(fileResults(project, 'task-001', q, true).map((r) => r.file.uri)).toEqual(['file:///b']);
  expect(fileResults(project, undefined, q, true)).toHaveLength(2);
});

it('keeps CAD originals outside the PDF filter', () => {
  const base = s.projects[0]!;
  const [item] = indexFiles({
    ...base,
    documents: [{ name: 'Ruta.DWG', uri: 'file:///ruta.dwg', image: false }],
  });
  expect(matches(item!, { ...allFilters, kind: 'Otros' })).toBe(true);
  expect(matches(item!, { ...allFilters, kind: 'PDF' })).toBe(false);
});

it('distinguishes file contents even when original names and sizes agree', () => {
  expect(compareBytes(Uint8Array.of(4, 8), Uint8Array.of(4, 8))).toContain('idéntico');
  expect(compareBytes(Uint8Array.of(4, 8), Uint8Array.of(8, 4))).toContain('distinto');
  expect(compareBytes(Uint8Array.of(), Uint8Array.of())).toContain('Faltan');
});

it('finds the same field photo by camera filename and activity label', () => {
  const camera = { ...photo, name: '137613e4-eb55-46c1-a3d5-881c797f140d.jpg' };
  const state = finish(changeTask(s, { mode: 'Evidencia', files: [camera] }));
  const [item] = indexFiles(state.projects[0]!);
  expect(item!.label).toBe('Foto de Colado');
  expect(item!.terms).toContain('foto de colado');
  expect(item!.terms).toContain(camera.name);
  expect(item!.file.name).toBe(camera.name);
});
