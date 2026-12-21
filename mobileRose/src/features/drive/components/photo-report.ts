import type { Indexed } from '@/shared/workspace/library';
function escape(value: string) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}
function figure(item: Indexed, i: number, read: (uri: string) => string) {
  const { file } = item;
  const mime = file.name.toLowerCase().split('.').pop();
  if (!mime || !['jpg', 'jpeg', 'png', 'webp'].includes(mime)) throw Error('format');
  const src = read(file.uri);
  return (
    '<figure><img src="data:image/' +
    (mime === 'jpg' ? 'jpeg' : mime) +
    ';base64,' +
    src +
    '"><figcaption><strong>' +
    (i + 1) +
    '. ' +
    escape(item.task?.title || file.name) +
    '</strong><p>' +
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
  read: (uri: string) => string,
) {
  let total = 0;
  function bounded(uri: string) {
    const data = read(uri);
    total += data.length;
    if (!data || total > 24000000) throw Error('size');
    return data;
  }
  return (
    '<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><style>body{font:14px sans-serif;margin:6%;color:#202529}figure{display:flex;break-inside:avoid;margin:16px 0;border-top:1px solid #bbb;padding:16px 0;gap:18px}img{width:47%;height:215px;object-fit:contain}figcaption{width:48%;overflow-wrap:anywhere;line-height:1.5}</style></head><body><h1>' +
    escape(title) +
    '</h1>' +
    escape(name) +
    ' · Originales sin marcas' +
    items.map((item, i) => figure(item, i, bounded)).join('') +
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
