/**
 * What a JPEG photo says about itself in its EXIF block: when the camera took it and, when the
 * phone stores it, where. Only those two are read; any other file, or a block that cannot be read,
 * says nothing. The time keeps the camera's clock, with its offset when the photo has one.
 */

export type PhotoExif = {
  /** `2026-12-10T09:41:22`, or with its offset: `2026-12-10T09:41:22-06:00`. */
  takenAt: string | null;
  where: { latitude: number; longitude: number } | null;
};

const NOTHING: PhotoExif = { takenAt: null, where: null };

/** Bytes per value of each TIFF type: BYTE, ASCII, SHORT, LONG, RATIONAL. */
const SIZES: Record<number, number> = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8 };

const TAG = {
  exif: 0x8769,
  gps: 0x8825,
  takenAt: 0x9003,
  offset: 0x9011,
  latitudeRef: 0x0001,
  latitude: 0x0002,
  longitudeRef: 0x0003,
  longitude: 0x0004,
} as const;

type Tiff = { view: DataView; base: number; little: boolean };
type Entry = { type: number; count: number; at: number };

const u16 = (tiff: Tiff, at: number) => tiff.view.getUint16(tiff.base + at, tiff.little);
const u32 = (tiff: Tiff, at: number) => tiff.view.getUint32(tiff.base + at, tiff.little);

/** Whether the JPEG segment at `at` is APP1 holding Exif. */
function isExif(bytes: Uint8Array, at: number): boolean {
  return (
    bytes[at + 1] === 0xe1 && String.fromCharCode(...bytes.subarray(at + 4, at + 10)) === 'Exif\0\0'
  );
}

/** The length of the JPEG segment at `at`, its two length bytes included. */
function segmentLength(bytes: Uint8Array, at: number): number {
  return ((bytes[at + 2] ?? 0) << 8) | (bytes[at + 3] ?? 0);
}

/** Where the TIFF header of the APP1 Exif segment starts, if the JPEG has one before its image. */
function tiffStart(bytes: Uint8Array): number | null {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  let at = 2;
  while (at + 10 <= bytes.length && bytes[at] === 0xff) {
    if (isExif(bytes, at)) return at + 10;
    const length = segmentLength(bytes, at);
    // The image data (SOS) starts: no Exif comes after it.
    if (bytes[at + 1] === 0xda || length < 2) return null;
    at += 2 + length;
  }
  return null;
}

/** The entries of the IFD at `ifd`, by tag; each value's place is its own or where it points. */
function entries(tiff: Tiff, ifd: number): Map<number, Entry> {
  const map = new Map<number, Entry>();
  const count = u16(tiff, ifd);
  for (let index = 0; index < count; index += 1) {
    const at = ifd + 2 + index * 12;
    const type = u16(tiff, at + 2);
    const values = u32(tiff, at + 4);
    const inline = (SIZES[type] ?? 1) * values <= 4;
    map.set(u16(tiff, at), { type, count: values, at: inline ? at + 8 : u32(tiff, at + 8) });
  }
  return map;
}

function ascii(tiff: Tiff, entry: Entry | undefined): string | null {
  if (!entry || entry.type !== 2) return null;
  const codes: number[] = [];
  for (let index = 0; index < entry.count; index += 1) {
    const code = tiff.view.getUint8(tiff.base + entry.at + index);
    if (code === 0) break;
    codes.push(code);
  }
  return String.fromCharCode(...codes).trim() || null;
}

/** Degrees from three rationals: degrees, minutes and seconds. */
function degrees(tiff: Tiff, entry: Entry | undefined): number | null {
  if (!entry || entry.type !== 5 || entry.count < 3) return null;
  const part = (index: number) => {
    const denominator = u32(tiff, entry.at + index * 8 + 4);
    return denominator ? u32(tiff, entry.at + index * 8) / denominator : Number.NaN;
  };
  const value = part(0) + part(1) / 60 + part(2) / 3600;
  return Number.isFinite(value) ? value : null;
}

/** `2026:12:10 09:41:22` (and `-06:00`) as an ISO local time; `null` for a blank clock. */
export function exifTime(stamp: string | null, offset: string | null): string | null {
  const match = /^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})$/.exec(stamp ?? '');
  if (!match || match[1] === '0000') return null;
  const [, year, month, day, hour, minute, second] = match;
  const zone = /^[+-]\d{2}:\d{2}$/.test(offset ?? '') ? offset : '';
  return `${year}-${month}-${day}T${hour}:${minute}:${second}${zone}`;
}

function whereOf(tiff: Tiff, gps: Map<number, Entry>): PhotoExif['where'] {
  const latitude = degrees(tiff, gps.get(TAG.latitude));
  const longitude = degrees(tiff, gps.get(TAG.longitude));
  if (latitude === null || longitude === null || (latitude === 0 && longitude === 0)) return null;
  const south = ascii(tiff, gps.get(TAG.latitudeRef)) === 'S';
  const west = ascii(tiff, gps.get(TAG.longitudeRef)) === 'W';
  const where = {
    latitude: south ? -latitude : latitude,
    longitude: west ? -longitude : longitude,
  };
  return Math.abs(where.latitude) <= 90 && Math.abs(where.longitude) <= 180 ? where : null;
}

function readTiff(tiff: Tiff): PhotoExif {
  const order = u16({ ...tiff, little: false }, 0);
  const little = order === 0x4949;
  if (!little && order !== 0x4d4d) return NOTHING;
  const header: Tiff = { ...tiff, little };
  const root = entries(header, u32(header, 4));
  const exif = root.get(TAG.exif);
  const gps = root.get(TAG.gps);
  const exifEntries = exif ? entries(header, u32(header, exif.at)) : new Map<number, Entry>();
  const takenAt = exifTime(
    ascii(header, exifEntries.get(TAG.takenAt)),
    ascii(header, exifEntries.get(TAG.offset)),
  );
  const where = gps ? whereOf(header, entries(header, u32(header, gps.at))) : null;
  return { takenAt, where };
}

/** When and where a JPEG says it was taken; nothing for any other file or a broken block. */
export function readExif(bytes: Uint8Array): PhotoExif {
  const start = tiffStart(bytes);
  if (start === null) return NOTHING;
  try {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    return readTiff({ view, base: start, little: false });
  } catch {
    // A pointer past the end of the file: the block is broken, so it says nothing.
    return NOTHING;
  }
}
