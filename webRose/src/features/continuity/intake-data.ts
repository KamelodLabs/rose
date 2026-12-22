import type { FileRef, SharedProject } from '@/shared/continuity/project';
import { mime } from '@/shared/continuity/attachment';
import { technical } from './formats';
import { revisions } from './catalog';
export type Candidate = { name: string; file?: FileRef; error?: string };
export function prepare(project: SharedProject, rows: Candidate[], folder: string, task: string) {
  const documents = [...project.documents];
  return rows.map((row) => {
    if (!row.file) return row;
    const file = { ...row.file, folder: folder.trim(), taskId: task || undefined };
    const prior = revisions({ ...project, documents }, file)[0];
    if (prior?.data === file.data) return { name: row.name, error: 'Igual a la última versión' };
    const next = { ...file, version: prior ? (prior.version ?? 1) + 1 : 1 };
    documents.unshift(next);
    return { name: row.name, file: next };
  });
}
function encode(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1]!);
    reader.onerror = reader.onabort = () => reject(Error());
    reader.readAsDataURL(file);
  });
}
export async function candidate(file: File): Promise<Candidate> {
  const { name, size } = file;
  if (!mime(name) && !technical(name)) return { name, error: 'Formato no compatible' };
  if (!size || size > 10485760) return { name, error: !size ? 'Archivo vacío' : 'Supera 10 MB' };
  try {
    const data = await encode(file);
    return {
      name,
      file: {
        name,
        data,
        image: !!mime(name)?.startsWith('image/'),
        added: new Date().toISOString(),
      },
    };
  } catch {
    return { name, error: 'No se pudo leer' };
  }
}
