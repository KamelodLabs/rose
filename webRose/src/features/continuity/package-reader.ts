import { exchangeIndex } from './exchange';
import { priceBook } from './bc3';
import { openZip, type ZipArchive } from '@/shared/lib/xlsx';
type Section = { title: string; detail: string; body: string };
export type DocumentIndex = { caption: string; sections: Section[] };
const limit = 2 * 1024 * 1024;
function xml(bytes: Uint8Array, root: string) {
  if (bytes.length > limit) throw new Error();
  const content = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  if (/<!DOCTYPE|<!ENTITY/i.test(content)) throw new Error();
  const doc = new DOMParser().parseFromString(content, 'application/xml');
  if (doc.documentElement.localName !== root || doc.querySelector('parsererror')) throw new Error();
  return doc.documentElement;
}
function paragraphs(zip: ZipArchive) {
  const entry = zip.list().find((e) => e.name === 'word/document.xml');
  if (!entry || entry.size > limit) throw new Error();
  const root = xml(zip.read(entry.name)!, 'document');
  const ns = root.namespaceURI;
  const sections: Section[] = [];
  const paragraphs = root.getElementsByTagNameNS(ns, 'p');
  for (const [index, node] of Array.from(paragraphs).entries()) {
    const body = Array.from(node.getElementsByTagNameNS(ns, 't'), (text) => text.textContent)
      .join('')
      .trim();
    if (body) sections.push({ title: 'Párrafo ' + (index + 1), detail: '', body });
  }
  return { caption: 'Texto principal · Sin formato, imágenes ni encabezados de página', sections };
}
const value = (element: Element, name: string) =>
  element.getElementsByTagNameNS('*', name)[0]?.textContent?.trim() ?? '';
function topic(bytes: Uint8Array): Section {
  const root = xml(bytes, 'Markup');
  const item = root.getElementsByTagNameNS('*', 'Topic')[0];
  if (!item) throw new Error();
  const messages = Array.from(root.getElementsByTagNameNS('*', 'Comment'))
    .filter((c) => c.hasAttribute('Guid'))
    .map((c) => value(c, 'Comment'));
  const title = value(item, 'Title') || 'Tema sin título';
  const detail = [
    item.getAttribute('TopicType'),
    item.getAttribute('TopicStatus'),
    value(item, 'AssignedTo'),
    item.getAttribute('Guid'),
  ]
    .filter(Boolean)
    .join(' · ');
  return {
    title,
    detail,
    body: [value(item, 'Description'), ...messages].filter(Boolean).join('\n\n'),
  };
}
function topics(data: Uint8Array) {
  const caption = 'Temas BCF · Sin modelo 3D ni vistas vinculadas';
  if (data[0] !== 80) return { caption, sections: [topic(data)] };
  const zip = openZip(data);
  const files = zip.list().filter((e) => /(^|\/)markup\.bcf$/i.test(e.name));
  if (!files.length || files.length > 500 || files.reduce((n, e) => n + e.size, 0) > limit)
    throw new Error();
  return { caption, sections: files.map((e) => topic(zip.read(e.name)!)) };
}
function archive(zip: ZipArchive) {
  const sections = zip
    .list()
    .filter((e) => !e.name.endsWith('/'))
    .map((e) => ({ title: e.name, body: '', detail: e.size.toLocaleString('es-MX') + ' bytes' }));
  return { caption: 'Contenido del ZIP · Tamaños declarados sin extraer archivos', sections };
}
export function readPackage(format: string, data: Uint8Array): DocumentIndex {
  if (format === 'xml' || format === 'xer') return exchangeIndex(data, format);
  if (format === 'bc3') return priceBook(data);
  if (format === 'docx') return paragraphs(openZip(data));
  if (format === 'zip') return archive(openZip(data));
  return topics(data);
}
