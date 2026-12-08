/** An XML element with its local name (namespace prefix dropped) and its own text. */
export type XmlElement = {
  name: string;
  attributes: Record<string, string>;
  children: XmlElement[];
  text: string;
};

/** The text is not XML this reader can parse. */
export class XmlFormatError extends Error {}

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};

const ATTRIBUTE = /([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;

function decodeEntity(match: string, entity: string): string {
  if (!entity.startsWith('#')) return NAMED_ENTITIES[entity] ?? match;
  const hex = entity[1] === 'x' || entity[1] === 'X';
  const code = Number.parseInt(entity.slice(hex ? 2 : 1), hex ? 16 : 10);
  return Number.isInteger(code) && code >= 0 && code <= 0x10ffff
    ? String.fromCodePoint(code)
    : match;
}

/** Decodes the five XML entities and numeric references. Nothing else is expanded. */
function decodeEntities(value: string): string {
  return value.includes('&') ? value.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, decodeEntity) : value;
}

function localName(name: string): string {
  const colon = name.indexOf(':');
  return colon === -1 ? name : name.slice(colon + 1);
}

function parseAttributes(source: string): Record<string, string> {
  const attributes: Record<string, string> = {};
  for (const match of source.matchAll(ATTRIBUTE)) {
    const name = match[1];
    if (name) attributes[name] = decodeEntities(match[2] ?? match[3] ?? '');
  }
  return attributes;
}

/** Index of the `>` that closes the tag opened at `open`, skipping quoted attribute values. */
function tagEnd(source: string, open: number): number {
  let cursor = open + 1;
  while (cursor < source.length) {
    const close = source.indexOf('>', cursor);
    const quote = source.slice(cursor, close === -1 ? undefined : close).search(/["']/);
    if (close === -1) break;
    if (quote === -1) return close;
    const quoteAt = cursor + quote;
    const quoteEnd = source.indexOf(source.charAt(quoteAt), quoteAt + 1);
    if (quoteEnd === -1) break;
    cursor = quoteEnd + 1;
  }
  throw new XmlFormatError('unterminated tag');
}

function skipPast(source: string, from: number, marker: string): number {
  const end = source.indexOf(marker, from);
  if (end === -1) throw new XmlFormatError(`missing ${marker}`);
  return end + marker.length;
}

function openElement(body: string, stack: XmlElement[]): void {
  const selfClosing = body.endsWith('/');
  const content = selfClosing ? body.slice(0, -1) : body;
  const space = content.search(/\s/);
  const element: XmlElement = {
    name: localName(space === -1 ? content : content.slice(0, space)),
    attributes: space === -1 ? {} : parseAttributes(content.slice(space)),
    children: [],
    text: '',
  };
  stack[stack.length - 1]?.children.push(element);
  if (!selfClosing) stack.push(element);
}

function readMarkup(source: string, open: number, stack: XmlElement[]): number {
  if (source.startsWith('<!--', open)) return skipPast(source, open, '-->');
  if (source.startsWith('<![CDATA[', open)) {
    const end = skipPast(source, open, ']]>');
    const current = stack[stack.length - 1];
    if (current && stack.length > 1) current.text += source.slice(open + 9, end - 3);
    return end;
  }
  if (source.startsWith('<?', open) || source.startsWith('<!', open)) {
    return skipPast(source, open, '>');
  }
  const close = tagEnd(source, open);
  const body = source.slice(open + 1, close).trim();
  if (body.startsWith('/')) {
    if (stack.length > 1) stack.pop();
  } else {
    openElement(body, stack);
  }
  return close + 1;
}

/**
 * Parses the XML of an Office Open XML part into a tree. It never fetches or expands external
 * entities or DTDs, so untrusted files cannot reach the file system or the network through it.
 */
export function parseXml(source: string): XmlElement {
  const document: XmlElement = { name: '#document', attributes: {}, children: [], text: '' };
  const stack: XmlElement[] = [document];
  let cursor = 0;
  while (cursor < source.length) {
    const open = source.indexOf('<', cursor);
    const textEnd = open === -1 ? source.length : open;
    const current = stack[stack.length - 1];
    if (current && stack.length > 1 && textEnd > cursor) {
      current.text += decodeEntities(source.slice(cursor, textEnd));
    }
    if (open === -1) break;
    cursor = readMarkup(source, open, stack);
  }
  const root = document.children[0];
  if (!root) throw new XmlFormatError('no root element');
  return root;
}

/** First child element with the given local name. */
export function childNamed(element: XmlElement, name: string): XmlElement | undefined {
  return element.children.find((child) => child.name === name);
}

/** Every child element with the given local name. */
export function childrenNamed(element: XmlElement, name: string): XmlElement[] {
  return element.children.filter((child) => child.name === name);
}
