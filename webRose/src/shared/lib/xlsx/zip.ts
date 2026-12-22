import { inflateSync } from 'fflate';

const END_OF_DIRECTORY = 0x06054b50;
const DIRECTORY_ENTRY = 0x02014b50;
const LOCAL_HEADER = 0x04034b50;
const MAX_ENTRIES = 4096;
const MAX_ENTRY_BYTES = 64 * 1024 * 1024;
/** Inflated bytes one archive may produce in total, however many entries are read. */
const MAX_TOTAL_BYTES = 128 * 1024 * 1024;

/** The bytes are not a ZIP archive this reader can open. */
export class ZipFormatError extends Error {}

type ZipEntry = { method: number; compressedSize: number; size: number; localOffset: number };

/** Entries of a ZIP archive, inflated one at a time on demand. */
export type ZipArchive = {
  list(): { name: string; size: number }[];
  read(name: string): Uint8Array | null;
};

function findEndOfDirectory(view: DataView): number {
  const lowest = Math.max(0, view.byteLength - 22 - 0xffff);
  for (let offset = view.byteLength - 22; offset >= lowest; offset -= 1) {
    if (view.getUint32(offset, true) === END_OF_DIRECTORY) return offset;
  }
  throw new ZipFormatError('not a zip archive');
}

function readDirectory(data: Uint8Array, view: DataView): Map<string, ZipEntry> {
  const end = findEndOfDirectory(view);
  const count = view.getUint16(end + 10, true);
  if (count > MAX_ENTRIES) throw new ZipFormatError('too many entries');
  const decoder = new TextDecoder();
  const entries = new Map<string, ZipEntry>();
  let offset = view.getUint32(end + 16, true);
  for (let index = 0; index < count; index += 1) {
    if (view.getUint32(offset, true) !== DIRECTORY_ENTRY) {
      throw new ZipFormatError('broken central directory');
    }
    const nameLength = view.getUint16(offset + 28, true);
    const name = decoder.decode(data.subarray(offset + 46, offset + 46 + nameLength));
    entries.set(name, {
      method: view.getUint16(offset + 10, true),
      compressedSize: view.getUint32(offset + 20, true),
      size: view.getUint32(offset + 24, true),
      localOffset: view.getUint32(offset + 42, true),
    });
    offset +=
      46 + nameLength + view.getUint16(offset + 30, true) + view.getUint16(offset + 32, true);
  }
  return entries;
}

function inflate(data: Uint8Array, view: DataView, entry: ZipEntry): Uint8Array {
  const local = entry.localOffset;
  if (view.getUint32(local, true) !== LOCAL_HEADER) throw new ZipFormatError('broken local header');
  const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
  const raw = data.subarray(start, start + entry.compressedSize);
  if (raw.length !== entry.compressedSize) throw new ZipFormatError('truncated entry');
  if (entry.method === 0) {
    if (raw.length !== entry.size) throw new ZipFormatError('invalid size');
    return raw;
  }
  if (entry.method !== 8) throw new ZipFormatError(`unsupported compression ${entry.method}`);
  if (entry.size > MAX_ENTRY_BYTES) throw new ZipFormatError('entry too large');
  // The declared size caps the output, so a forged entry cannot inflate past it.
  const bytes = inflateSync(raw, { out: new Uint8Array(entry.size + 1) });
  if (bytes.length !== entry.size) throw new ZipFormatError('invalid size');
  return bytes;
}

function guarded<T>(run: () => T): T {
  try {
    return run();
  } catch (error) {
    if (error instanceof ZipFormatError) throw error;
    throw new ZipFormatError('unreadable zip archive', { cause: error });
  }
}

/** Opens a ZIP archive held in memory (stored or deflated entries, no ZIP64). */
export function openZip(data: Uint8Array): ZipArchive {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const entries = guarded(() => readDirectory(data, view));
  let budget = MAX_TOTAL_BYTES;
  return {
    list: () => Array.from(entries, ([name, entry]) => ({ name, size: entry.size })),
    read(name) {
      const entry = entries.get(name);
      if (!entry) return null;
      budget -= entry.size;
      if (budget < 0) throw new ZipFormatError('archive inflates past its limit');
      return guarded(() => inflate(data, view, entry));
    },
  };
}
