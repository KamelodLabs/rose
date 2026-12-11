import { describe, expect, it } from 'vitest';
import { exifTime, readExif } from '../lib/exif';

type Field = { tag: number; type: number; count: number; value: number[] | string };

/**
 * A TIFF block as a camera writes it into a JPEG: IFD0 pointing at the Exif and GPS IFDs, the
 * time the photo was taken and where. Values longer than four bytes go after the IFDs.
 */
function tiffBlock(little: boolean, gps = true): Uint8Array {
  const buffer = new ArrayBuffer(256);
  const view = new DataView(buffer);
  let tail = 160;
  const put = (at: number, field: Field) => {
    view.setUint16(at, field.tag, little);
    view.setUint16(at + 2, field.type, little);
    view.setUint32(at + 4, field.count, little);
    const bytes =
      typeof field.value === 'string'
        ? [...field.value].map((char) => char.charCodeAt(0)).concat(0)
        : field.value;
    if (field.type === 4) {
      view.setUint32(at + 8, bytes[0] ?? 0, little);
    } else if (field.type === 5) {
      view.setUint32(at + 8, tail, little);
      bytes.forEach((value, index) => view.setUint32(tail + index * 4, value, little));
      tail += bytes.length * 4;
    } else if (bytes.length <= 4) {
      bytes.forEach((value, index) => view.setUint8(at + 8 + index, value));
    } else {
      view.setUint32(at + 8, tail, little);
      bytes.forEach((value, index) => view.setUint8(tail + index, value));
      tail += bytes.length;
    }
  };
  const ifd = (at: number, fields: Field[]) => {
    view.setUint16(at, fields.length, little);
    fields.forEach((field, index) => put(at + 2 + index * 12, field));
    view.setUint32(at + 2 + fields.length * 12, 0, little);
  };
  view.setUint16(0, little ? 0x4949 : 0x4d4d, false);
  view.setUint16(2, 42, little);
  view.setUint32(4, 8, little);
  ifd(8, [
    { tag: 0x8769, type: 4, count: 1, value: [40] },
    ...(gps ? [{ tag: 0x8825, type: 4, count: 1, value: [72] }] : []),
  ]);
  ifd(40, [
    { tag: 0x9003, type: 2, count: 20, value: '2026:12:10 09:41:22' },
    { tag: 0x9011, type: 2, count: 7, value: '-06:00' },
  ]);
  // 21° 1' 16.68" N, 89° 37' 25.356" W
  ifd(72, [
    { tag: 0x0001, type: 2, count: 2, value: 'N' },
    { tag: 0x0002, type: 5, count: 3, value: [21, 1, 1, 1, 1668, 100] },
    { tag: 0x0003, type: 2, count: 2, value: 'W' },
    { tag: 0x0004, type: 5, count: 3, value: [89, 1, 37, 1, 25356, 1000] },
  ]);
  return new Uint8Array(buffer, 0, tail);
}

/** A JPEG whose APP1 segment holds `tiff`, after a JFIF APP0 segment, then its image data. */
function jpeg(tiff: Uint8Array): Uint8Array {
  const app0 = [0xff, 0xe0, 0x00, 0x07, 0x4a, 0x46, 0x49, 0x46, 0x00];
  const length = tiff.length + 8;
  const app1 = [
    0xff,
    0xe1,
    length >> 8,
    length & 0xff,
    ...'Exif'.split('').map((c) => c.charCodeAt(0)),
    0,
    0,
  ];
  return new Uint8Array([
    0xff,
    0xd8,
    ...app0,
    ...app1,
    ...tiff,
    0xff,
    0xda,
    0x00,
    0x02,
    0xff,
    0xd9,
  ]);
}

describe('readExif', () => {
  it('reads when and where a photo was taken, in either byte order', () => {
    for (const little of [true, false]) {
      const exif = readExif(jpeg(tiffBlock(little)));
      expect(exif.takenAt).toBe('2026-12-10T09:41:22-06:00');
      expect(exif.where?.latitude).toBeCloseTo(21.0213, 4);
      expect(exif.where?.longitude).toBeCloseTo(-89.62371, 4);
    }
  });

  it('reads the time of a photo that does not say where', () => {
    expect(readExif(jpeg(tiffBlock(true, false)))).toEqual({
      takenAt: '2026-12-10T09:41:22-06:00',
      where: null,
    });
  });

  it('says nothing for a photo without EXIF, another file or a broken block', () => {
    expect(readExif(new Uint8Array([0xff, 0xd8, 0xff, 0xda, 0x00, 0x02]))).toEqual({
      takenAt: null,
      where: null,
    });
    expect(readExif(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toEqual({
      takenAt: null,
      where: null,
    });
    const broken = jpeg(tiffBlock(true)).slice(0, 40);
    expect(readExif(broken)).toEqual({ takenAt: null, where: null });
  });
});

describe('exifTime', () => {
  it('writes the camera clock as an ISO time, with its offset when valid', () => {
    expect(exifTime('2026:12:10 09:41:22', null)).toBe('2026-12-10T09:41:22');
    expect(exifTime('2026:12:10 09:41:22', '+01:00')).toBe('2026-12-10T09:41:22+01:00');
    expect(exifTime('2026:12:10 09:41:22', 'local')).toBe('2026-12-10T09:41:22');
    expect(exifTime('0000:00:00 00:00:00', null)).toBeNull();
    expect(exifTime(null, null)).toBeNull();
  });
});
