import { stamp, uuid } from './shelf';

export type DocumentRecord = {
  project: string;
  id: string;
  folder: string;
  file: File;
  version: number;
  at: string;
  activity: string;
  note: string;
};
const store = 'files';
function open() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open('duspine-vault', 1);
    req.onupgradeneeded = () =>
      req.result.createObjectStore(store, { keyPath: 'id' }).createIndex('project', 'project');
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(Error());
    req.onsuccess = () => resolve(req.result);
  });
}
export function versions(
  project: string,
  existing: DocumentRecord[],
  batch: File[],
  folder: string,
) {
  const incoming: DocumentRecord[] = [];
  for (const file of batch) {
    const previous = [...existing, ...incoming].filter(
      (d) =>
        d.project === project &&
        d.folder === folder &&
        d.file.name.toLowerCase() === file.name.toLowerCase(),
    );
    const version = previous.reduce((max, d) => Math.max(max, d.version), 0) + 1;
    incoming.push({
      project,
      id: uuid(),
      folder,
      file,
      version,
      at: stamp(),
      activity: '',
      note: '',
    });
  }
  return incoming;
}
type Activity = (step: 'reading' | 'building') => void;
async function transaction(
  project: string,
  add?: (rows: DocumentRecord[]) => DocumentRecord[],
  activity?: Activity,
) {
  const db = await open();
  try {
    return await new Promise<DocumentRecord[]>((resolve, reject) => {
      const tx = db.transaction(store, add ? 'readwrite' : 'readonly');
      const table = tx.objectStore(store);
      activity?.('reading');
      const req = table.index('project').getAll(project);
      let result: DocumentRecord[] = [];
      req.onsuccess = () => {
        const rows: DocumentRecord[] = req.result;
        if (!add) {
          result = rows;
          return;
        }
        try {
          activity?.('building');
          result = add(rows);
          for (const row of result) table.put(row);
        } catch {
          tx.abort();
        }
      };
      tx.oncomplete = () =>
        resolve(result.sort((a, b) => b.at.localeCompare(a.at) || b.version - a.version));
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
export const listDocuments = (project: string) => transaction(project);
export const storeFiles = (project: string, files: File[], folder: string, activity?: Activity) =>
  transaction(project, (rows) => versions(project, rows, files, folder), activity);
export function annotate(doc: DocumentRecord, note: string, activity: string) {
  return transaction(doc.project, (rows) => {
    const row = rows.find((r) => r.id === doc.id);
    if (!row || row.note !== doc.note || row.activity !== doc.activity) throw Error();
    return [{ ...row, note, activity }];
  });
}
export function preview(name: string) {
  const ext = name.split('.').pop()?.toLowerCase();
  if (!ext) return 'stored';
  if (['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext)) return 'image';
  if (['mp4', 'webm'].includes(ext)) return 'video';
  if (['wav', 'mp3', 'm4a', 'ogg'].includes(ext)) return 'audio';
  if (['txt', 'csv', 'xml', 'bc3', 'xer', 'ifc', 'dxf'].includes(ext)) return 'text';
  return ext === 'pdf' ? 'pdf' : 'stored';
}
