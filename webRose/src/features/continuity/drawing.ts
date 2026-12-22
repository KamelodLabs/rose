type Pair = [number, string];
type Point = [number, number];
type Entity = { layer: string; path: string; min: Point; max: Point };
type Drawing = { items: Entity[]; skipped: number };
function uint(bytes: string, i: number) {
  return (
    bytes.charCodeAt(i) * 16777216 +
    bytes.charCodeAt(i + 1) * 65536 +
    bytes.charCodeAt(i + 2) * 256 +
    bytes.charCodeAt(i + 3)
  );
}
function png(bytes: string, start: number) {
  const width = uint(bytes, start + 16),
    height = uint(bytes, start + 20);
  if (
    !width ||
    !height ||
    width * height > 4194304 ||
    bytes.slice(start + 12, start + 16) !== 'IHDR'
  )
    return;
  let offset = start + 8;
  for (let i = 0; i < 512; i++) {
    const size = uint(bytes, offset);
    const type = bytes.slice(offset + 4, offset + 8);
    offset += size + 12;
    if (!Number.isSafeInteger(offset) || offset > bytes.length) return;
    if (type === 'IEND') return { width, height, data: btoa(bytes.slice(start, offset)) };
  }
}
export function dwg(data: string) {
  const bytes = atob(data.slice(0, 2796200));
  const version = bytes.slice(0, 6);
  if (!/^AC\d{4}$/.test(version)) return;
  const start = bytes.indexOf('\x89PNG\r\n\x1a\n', 6);
  return { version, preview: start === -1 ? undefined : png(bytes, start) };
}
function value(pairs: Pair[], id: number) {
  const v = pairs.find(([key]) => key === id)?.[1];
  return v ? Number(v) : NaN;
}
function bounds(points: Point[]) {
  const min: Point = [Infinity, Infinity],
    max: Point = [-Infinity, -Infinity];
  for (const [x, y] of points) {
    if (!Number.isFinite(x) || !Number.isFinite(y) || Math.abs(x) > 1e12 || Math.abs(y) > 1e12)
      return;
    min[0] = Math.min(min[0], x);
    min[1] = Math.min(min[1], y);
    max[0] = Math.max(max[0], x);
    max[1] = Math.max(max[1], y);
  }
  return { min, max };
}
function shape(points: Point[], path: string, layer: string) {
  const box = bounds(points);
  if (box) return { ...box, path, layer };
}
function polyline(pairs: Pair[], layer: string) {
  if (pairs.some(([k, v]) => k === 42 && Number(v) !== 0)) return;
  const xs = pairs.filter(([k]) => k === 10);
  const ys = pairs.filter(([k]) => k === 20);
  if (xs.length !== ys.length || xs.length < 2 || xs.length !== value(pairs, 90)) return;
  const points = xs.map(([, x], i): Point => [x ? Number(x) : NaN, -Number(ys[i]![1] || NaN)]);
  const close = value(pairs, 70) & 1 ? 'Z' : '';
  return shape(points, 'M' + points.join('L') + close, layer);
}
function planar(pairs: Pair[]) {
  return !pairs.some(
    ([k, v]) =>
      ([30, 31, 38, 67, 210, 220].includes(k) && Number(v) !== 0) || (k === 230 && Number(v) !== 1),
  );
}
function entity(kind: string, pairs: Pair[]) {
  if (!planar(pairs)) return;
  const layer = pairs.find(([id]) => id === 8)?.[1] || '0';
  const x = value(pairs, 10),
    y = -value(pairs, 20);
  if (kind === 'LWPOLYLINE') return polyline(pairs, layer);
  if (kind === 'LINE') {
    const end: Point = [value(pairs, 11), -value(pairs, 21)];
    return shape([[x, y], end], 'M' + [x, y] + 'L' + end, layer);
  }
  const r = value(pairs, 40);
  if (kind === 'CIRCLE' && r > 0) {
    const arc = 'a' + [r, r] + ' 0 1 0 ';
    return shape(
      [
        [x - r, y - r],
        [x + r, y + r],
      ],
      'M' + [x - r, y] + arc + [2 * r, 0] + arc + [-2 * r, 0],
      layer,
    );
  }
}
function collect(model: Drawing, kind: string, pairs: Pair[]) {
  if (model.items.length >= 5000) throw new Error('Demasiadas entidades');
  const item = entity(kind, pairs);
  if (item) model.items.push(item);
  else model.skipped++;
}
export function drawing(data: string) {
  if (data.length > 5600000) throw new Error('Plano grande');
  const bytes = atob(data);
  if (bytes.includes('\x00')) throw new Error('Archivo binario');
  const lines = bytes.split(/\r?\n/);
  if (lines.length > 400000) throw new Error('Demasiados grupos');
  if (!/\bENDSEC\s+0\s+EOF\s*$/.test(bytes)) throw new Error('DXF incompleto');
  const result = entities(lines);
  const box = bounds(result.items.flatMap((item) => [item.min, item.max]));
  if (!box || !result.items.length) throw new Error('Sin entidades compatibles');
  const [x, y] = box.min;
  const width = box.max[0] - x,
    height = box.max[1] - y;
  const pad = Math.max(width, height, 1) * 0.05;
  return {
    ...result,
    frame: [x - pad, y - pad, width + 2 * pad, height + 2 * pad].join(' '),
    layers: Array.from(new Set(result.items.map((t) => t.layer))),
  };
}

function entities(lines: string[]) {
  const result: Drawing = { items: [], skipped: 0 };
  let inside = false,
    kind = '',
    pairs: Pair[] = [];
  for (let i = 0; i + 1 < lines.length; i += 2) {
    const code = codeOf(lines[i]!),
      v = lines[i + 1]!.trim();
    if (code === 0) {
      if (inside && kind !== 'SECTION') collect(result, kind, pairs);
      kind = v;
      pairs = [];
      if (v === 'ENDSEC') inside = false;
    } else if (kind === 'SECTION' && code === 2) inside = v === 'ENTITIES';
    else if (inside) pairs.push([code, v]);
  }
  return result;
}

function codeOf(value: string) {
  const code = value.trim();
  if (!/^\d{1,4}$/.test(code)) throw new Error('Grupo DXF no válido');
  return Number(code);
}

export function revit(data: string) {
  const bytes = atob(data);
  if (
    !bytes.startsWith('\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1') ||
    !bytes.includes('RevitPreview'.split('').join('\0'))
  )
    return;
  const index = bytes.indexOf('\x89PNG\r\n\x1a\n');
  return { version: 'Revit', preview: index < 0 ? undefined : png(bytes, index) };
}
