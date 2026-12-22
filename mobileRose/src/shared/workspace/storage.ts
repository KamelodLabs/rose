import { validShift } from './shift';
import { identity } from './continuity';
import { technical } from './formats';
import { Directory, File, Paths } from 'expo-file-system';
import { decode, initial, type Attachment, type Workspace } from './model';

const sandbox = process.env.EXPO_PUBLIC_DUSPINE_SANDBOX;
const prefix = sandbox && /^[a-z0-9]+$/i.test(sandbox) ? 'duspine-' + sandbox + '-' : 'duspine-';
const snapshot = (name: string) => new File(Paths.document, prefix + name + '.json');

type Snapshot = Workspace & { localRevision?: string };
let checked: Workspace | undefined;
let revision: string | undefined;
let lastDraft: string | undefined;

function unpack(text: string) {
  const { localRevision, ...state } = decode(text) as Snapshot;
  return { localRevision, state };
}
function restoreDraft(state: Workspace, key: string, name: string) {
  const source = snapshot(name);
  if (!source.exists) return state;
  const text = source.textSync();
  const draft = JSON.parse(text);
  if (draft.revision !== key) return state;
  const p = state.projects[state.active]!;
  if (typeof draft.note !== 'string' || typeof draft.quantity !== 'string')
    throw new Error('Invalid draft');
  const task = p.tasks[p.selected]!;
  if (!validShift(draft.shiftLog)) throw Error('Invalid field details');
  const next = { ...task, shiftLog: draft.shiftLog, note: draft.note, quantity: draft.quantity };
  p.tasks[p.selected] = next;
  lastDraft = text;
  return state;
}
function recoverDraft(state: Workspace, key: string) {
  try {
    return restoreDraft(state, key, 'draft-backup');
  } catch {
    return state;
  }
}
export async function loadStartup() {
  const file = snapshot('workspace');
  if (!file.exists) return load();
  try {
    const raw = await file.text();
    return load(raw);
  } catch {
    return load();
  }
}
export function load(raw?: string) {
  const main = snapshot('workspace');
  const backup = snapshot('backup');
  checked = undefined;
  revision = undefined;
  lastDraft = undefined;
  if (!main.exists && !backup.exists) return { state: initial, recovered: false };
  let parsed: ReturnType<typeof unpack>;
  try {
    parsed = unpack(raw ?? main.textSync());
  } catch {
    return { state: unpack(backup.textSync()).state, recovered: true };
  }
  const { state, localRevision } = parsed;
  revision = localRevision;
  checked = state;
  if (!localRevision) return { state, recovered: false };
  try {
    return { state: restoreDraft(state, localRevision, 'draft'), recovered: false };
  } catch {
    return { state: recoverDraft(state, localRevision), recovered: true };
  }
}

function replace(name: string, data: string) {
  const temp = snapshot('next');
  temp.writeSync(data);
  if (temp.textSync() !== data) throw new Error('Incomplete write');
  temp.moveSync(snapshot(name), { overwrite: true });
}
// Only a text edit based on the last durable state can reuse its selected task.
export function save(state: Workspace, textBase?: Workspace) {
  if (revision && textBase && checked === textBase) {
    const p = state.projects[state.active]!;
    const { note, quantity, shiftLog } = p.tasks[p.selected]!;
    const data = JSON.stringify({ revision, note, quantity, shiftLog });
    if (lastDraft) replace('draft-backup', lastDraft);
    replace('draft', data);
    lastDraft = data;
  } else {
    const localRevision = identity();
    if (checked) replace('backup', JSON.stringify(checked));
    replace('workspace', JSON.stringify({ ...state, localRevision }));
    // The committed revision already invalidates any older overlay, even after interruption.
    for (const name of ['draft', 'draft-backup']) {
      if (snapshot(name).exists) replace(name, '{}');
    }
    revision = localRevision;
    lastDraft = undefined;
  }
  checked = state;
}

export async function pickSchedule() {
  const selected = await File.pickFileAsync({
    mimeTypes: [
      'text/csv',
      'text/comma-separated-values',
      'text/plain',
      'text/tab-separated-values',
      'application/vnd.ms-excel',
    ],
  });
  if (selected.canceled) return null;
  const file = selected.result;
  if (file.size > 65536) throw Error('Elige un CSV de hasta 64 KB.');
  const bytes = await file.bytes();
  if (bytes.length > 65536) throw Error('Elige un CSV de hasta 64 KB.');
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

export async function pick(photoUri?: string, documents = false): Promise<Attachment | null> {
  if (photoUri) return persist(new File(photoUri));
  const selected = await File.pickFileAsync({
    mimeTypes: documents ? ['*/*'] : ['image/*', 'application/pdf'],
  });
  if (selected.canceled) return null;
  return persist(selected.result, documents);
}
async function persist(source: File, documents = false): Promise<Attachment> {
  if (source.size > 10 * 1024 * 1024) throw new Error('Attachment too large');
  const format = documents ? sourceFormat(source) : '';
  if (format) return copyOriginal(source, format);
  return persistMedia(source);
}
async function persistMedia(source: File) {
  const types: Record<string, string> = {
    'image/png': 'png',
    'image/jpeg': 'jpg',
    'image/webp': 'webp',
    'image/heic': 'heic',
    'application/pdf': 'pdf',
  };
  const extension = types[source.type] ?? source.name.split('.').pop()?.toLowerCase() ?? '';
  if (!/^(jpg|jpeg|png|webp|heic|pdf)$/.test(extension)) throw new Error('Unsupported attachment');
  const copy = new File(Paths.document, prefix + Date.now() + '.' + extension);
  await source.copy(copy);
  if (!copy.exists || !copy.size) throw new Error('Missing attachment');
  const name = /\.(jpe?g|png|webp|heic|pdf)$/i.test(source.name) ? source.name : copy.name;
  return { name, uri: copy.uri, image: extension !== 'pdf' };
}

export async function preview(file: Attachment) {
  const local = new File(file.uri);
  if (file.image) return file.uri;
  if (technical(file.name)) throw new Error('Original only');
  if (!local.exists || !(await local.canPreview())) throw new Error('No viewer');
  await local.preview();
  return null;
}

export function release(url: string) {
  void url; /* Native images use persistent file URLs. */
}
export function preserve() {
  for (const name of ['workspace', 'backup', 'draft', 'draft-backup']) {
    const source = snapshot(name);
    if (source.exists) source.copySync(snapshot(name + '-recovery-' + Date.now()));
  }
}

async function copyOriginal(source: File, extension: string) {
  const copy = new File(Paths.document, prefix + Date.now() + '.' + extension);
  await source.copy(copy);
  if (!copy.exists || !copy.size || copy.size !== source.size)
    throw new Error('Incomplete attachment');
  const name = sourceName(source.name);
  return {
    name: technical(name) ? name : 'Documento-' + Date.now() + '.' + extension,
    uri: copy.uri,
    image: false,
  };
}

function sourceName(name: string) {
  try {
    return (
      decodeURIComponent(name)
        .split(/[\\/:]/)
        .at(-1) ?? ''
    );
  } catch {
    return name;
  }
}
function sourceFormat(source: File) {
  const known: Record<string, string> = {
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
    'application/vnd.ms-excel': 'xls',
    'image/vnd.dwg': 'dwg',
    'application/acad': 'dwg',
    'image/vnd.dxf': 'dxf',
    'text/csv': 'csv',
    'application/zip': 'zip',
  };
  return technical(sourceName(source.name)) || known[source.type];
}
export async function saveCopy(file: Attachment) {
  const name = sourceName(file.name);
  if (!technical(name)) throw new Error('Unsupported file');
  const data = await new File(file.uri).bytes();
  if (!data.length) throw new Error('Empty file');
  const folder = await Directory.pickDirectoryAsync();
  if (folder.list().some((item) => sourceName(item.name).toLowerCase() === name.toLowerCase()))
    return 'Ya hay un archivo con ese nombre. Elige otra carpeta.';
  const dest = folder.createFile(name, 'application/octet-stream');
  await dest.write(data);
  const saved = await dest.bytes();
  if (saved.length !== data.length || !saved.every((byte, i) => byte === data[i]))
    throw new Error('Incomplete copy');
  return 'Copia guardada en la carpeta elegida.';
}

export async function originalBytes(uri: string) {
  return new File(uri).bytes();
}
