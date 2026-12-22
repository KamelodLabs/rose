import type { Indexed } from '@/shared/workspace/library';
function escape(value: string) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}
type Media = { read: (uri: string) => string; ratios?: ReadonlyMap<string, number> };

function overlay(file: Indexed['file'], ratio: number) {
  if (!Number.isFinite(ratio) || ratio <= 0) throw Error('size');
  const lines = file.marks!.map(({ points }) => {
    const coords = points.map(([x, y]) => x * ratio + ',' + y).join(' ');
    const shape =
      points.length === 1
        ? '<circle cx="' + points[0]![0] * ratio + '" cy="' + points[0]![1] + '" r="300"/>'
        : '<polyline points="' + coords + '"/>';
    return (
      '<g stroke="#171717" stroke-width="90">' +
      shape +
      '</g><g stroke="#ffcc20" stroke-width="50">' +
      shape +
      '</g>'
    );
  });
  return (
    '<svg viewBox="0 0 ' +
    10000 * ratio +
    ' 10000" fill="none" stroke-linejoin="round" stroke-linecap="round">' +
    lines.join('') +
    '</svg>'
  );
}

export function markAuthors(file: Indexed['file']) {
  return 'Marcas de ' + Array.from(new Set(file.marks?.map((m) => m.author))).join(', ');
}

function imageType(name: string) {
  const mime = name.toLowerCase().split('.').pop();
  if (!mime || !['jpg', 'jpeg', 'png', 'webp'].includes(mime)) throw Error('format');
  return mime === 'jpg' ? 'jpeg' : mime;
}

function figure(item: Indexed, i: number, { read, ratios }: Media) {
  const { file } = item;
  const mime = imageType(file.name);
  const src = read(file.uri);
  const ink = ratios && file.marks?.length ? overlay(file, ratios.get(file.uri) ?? 0) : '';
  return (
    '<figure><div><img src="data:image/' +
    mime +
    ';base64,' +
    src +
    '">' +
    ink +
    '</div><figcaption><strong>' +
    (i + 1) +
    '. ' +
    escape(item.task?.title || file.name) +
    '</strong>' +
    (ink ? '<p>' + escape(markAuthors(file)) + '</p>' : '') +
    '<p>' +
    escape(caption(item)) +
    '</p>' +
    escape(source(item)) +
    '</figcaption></figure>'
  );
}
export function photoReport(
  name: string,
  title: string,
  items: Indexed[],
  { read, ratios }: Media,
) {
  let total = 0;
  function bounded(uri: string) {
    const data = read(uri);
    total += data.length;
    if (!data || total > 24000000) throw Error('size');
    return data;
  }
  return (
    '<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><style>body{font:14px sans-serif;margin:6%;color:#202529}figure{display:flex;break-inside:avoid;margin:16px 0;border-top:1px solid #bbb;padding:16px 0;gap:18px}figure>div{position:relative;width:47%;height:215px}img,svg{position:absolute;top:0;left:0;width:100%;height:100%;object-fit:contain}figcaption{width:48%;overflow-wrap:anywhere;line-height:1.5}</style></head><body><h1>' +
    escape(title) +
    '</h1>' +
    escape(name) +
    (ratios ? ' · Con marcas' : ' · Originales sin marcas') +
    items.map((item, i) => figure(item, i, { read: bounded, ratios })).join('') +
    '</body></html>'
  );
}
function caption({ file, report }: Indexed) {
  return report?.note ?? file.filing?.[0]?.note ?? '';
}
function source({ file, date, report }: Indexed) {
  return [
    report?.authorName,
    date && new Date(date).toLocaleString('es-MX'),
    file.name,
    report?.reportId,
  ]
    .filter(Boolean)
    .join(' · ');
}
