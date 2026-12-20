import { File, Paths } from 'expo-file-system';
import { decode, initial, type Attachment, type Workspace } from './model';

const snapshot = (name: string) => new File(Paths.document, 'duspine-' + name + '.json');

export function load() {
  const main = snapshot('workspace');
  const backup = snapshot('backup');
  if (!main.exists && !backup.exists) return { state: initial, recovered: false };
  try {
    return { state: decode(main.textSync()), recovered: false };
  } catch {
    return { state: decode(backup.textSync()), recovered: true };
  }
}

export function save(state: Workspace) {
  const main = snapshot('workspace');
  const temp = snapshot('next');
  const data = JSON.stringify(state);
  temp.writeSync(data);
  if (temp.textSync() !== data) throw new Error('Incomplete write');
  if (main.exists) {
    const previous = main.textSync();
    let valid = false;
    try {
      decode(previous);
      valid = true;
    } catch {
      /* Preserve the last readable backup. */
    }
    if (valid) snapshot('backup').writeSync(previous);
  }
  temp.moveSync(main, { overwrite: true });
}

export async function pick(): Promise<Attachment | null> {
  const selected = await File.pickFileAsync({ mimeTypes: ['image/*', 'application/pdf'] });
  if (selected.canceled) return null;
  const source = selected.result;
  const types: Record<string, string> = {
    'image/png': 'png',
    'image/jpeg': 'jpg',
    'image/webp': 'webp',
    'image/heic': 'heic',
    'application/pdf': 'pdf',
  };
  const extension = types[source.type] ?? source.name.split('.').pop()?.toLowerCase() ?? '';
  if (!/^(jpg|jpeg|png|webp|heic|pdf)$/.test(extension)) throw new Error('Unsupported attachment');
  const copy = new File(Paths.document, 'duspine-' + Date.now() + '.' + extension);
  await source.copy(copy);
  if (!copy.exists || !copy.size) throw new Error('Missing attachment');
  const name = /\.(jpe?g|png|webp|heic|pdf)$/i.test(source.name) ? source.name : copy.name;
  return { name, uri: copy.uri, image: extension !== 'pdf' };
}

export async function preview(file: Attachment) {
  const local = new File(file.uri);
  if (!local.exists || !(await local.canPreview())) throw new Error('No viewer');
  await local.preview();
}
