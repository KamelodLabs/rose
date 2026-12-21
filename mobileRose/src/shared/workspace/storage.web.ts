import { technical, technicalTypes } from './formats';
import { decode, initial, type Attachment, type Workspace } from './model';

const main = 'duspine.workspace';
const backup = 'duspine.backup';
let observed: string | null = null;
let previous: string | null = null;

export function load() {
  observed = localStorage.getItem(main);
  const copy = localStorage.getItem(backup);
  previous = null;
  if (observed === null && copy === null) return { state: initial, recovered: false };
  try {
    const state = decode(observed ?? '');
    previous = observed;
    return { state, recovered: false };
  } catch {
    return { state: decode(copy ?? ''), recovered: true };
  }
}

export function save(state: Workspace) {
  const text = JSON.stringify(state);
  if (localStorage.getItem(main) !== observed) throw new Error('Another tab changed this project');
  if (previous !== null) localStorage.setItem(backup, previous);
  localStorage.setItem(main, text);
  observed = previous = text;
}

export function preserve() {
  for (const key of [main, backup]) {
    const source = localStorage.getItem(key);
    if (source !== null) localStorage.setItem(key + '.recovery.' + Date.now(), source);
  }
  observed = localStorage.getItem(main);
  previous = null;
}

function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('duspine.evidence', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('files');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

async function blob(key: string, source?: File): Promise<Blob> {
  const db = await database();
  try {
    return await new Promise<Blob>((resolve, reject) => {
      const tx = db.transaction('files', source ? 'readwrite' : 'readonly');
      const store = tx.objectStore('files');
      const request = source ? store.add(source, key) : store.get(key);
      tx.onabort = () => reject(tx.error);
      tx.oncomplete = () => {
        const result = source ?? request.result;
        if (result instanceof Blob) resolve(result);
        else reject(new Error('Attachment missing'));
      };
    });
  } finally {
    db.close();
  }
}

export async function pick(photoUri?: string, documents = false): Promise<Attachment | null> {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept =
    'image/jpeg,image/png,image/webp,application/pdf' +
    (documents ? ',.' + technicalTypes.join(',.') : '');
  const file = photoUri?.startsWith('data:image/jpeg')
    ? new File([await (await fetch(photoUri)).blob()], 'foto.jpg', { type: 'image/jpeg' })
    : await new Promise<File | null>((resolve) => {
        input.onchange = () => resolve(input.files?.[0] ?? null);
        input.oncancel = () => resolve(null);
        input.click();
      });
  if (!file) return null;
  if (!file.size || file.size > 10 * 1024 * 1024 || !compatible(input, file, documents))
    throw new Error('Invalid attachment');
  const uri = 'duspine:' + crypto.randomUUID();
  await blob(uri, file);
  return { uri, name: file.name, image: file.type.startsWith('image/') };
}

export async function preview(file: Attachment) {
  const data = await blob(file.uri);
  const url = URL.createObjectURL(data);
  if (file.image) return url;
  const link = document.createElement('a');
  link.download = file.name;
  link.href = url;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  return null;
}
export function release(url: string) {
  URL.revokeObjectURL(url);
}

function compatible(input: HTMLInputElement, file: File, documents: boolean) {
  return input.accept.split(',').includes(file.type) || Boolean(documents && technical(file.name));
}

export async function saveCopy(file: Attachment) {
  await preview(file);
  return 'Descarga solicitada.';
}

export async function originalBytes(uri: string) {
  return new Uint8Array(await (await blob(uri)).arrayBuffer());
}

export async function loadStartup() {
  return load();
}
