import { applyTint, readThemeColors } from './colors';
import { childNamed, childrenNamed, parseXml, XmlFormatError, type XmlElement } from './xml';
import { openZip, ZipFormatError, type ZipArchive } from './zip';

export type CellValue = string | number | boolean | null;

/** A solid cell fill. `key` tells fills apart; `color` is `#RRGGBB` when it can be resolved. */
export type CellFill = { key: string; color: string | null };

export type SheetCell = { row: number; col: number; value: CellValue; fill: CellFill | null };

/** A merged range, 1-based and inclusive. */
export type CellRange = { top: number; left: number; bottom: number; right: number };

export type Sheet = {
  name: string;
  cells: SheetCell[];
  merges: CellRange[];
  cell(row: number, col: number): SheetCell | undefined;
  mergeAt(row: number, col: number): CellRange | undefined;
};

export type Workbook = { sheets: Sheet[] };

/** The file is not an .xlsx workbook this reader can open. */
export class XlsxFormatError extends Error {}

/** Builds a sheet with its lookups. `readWorkbook` uses it; tests can too. */
export function createSheet(name: string, cells: SheetCell[], merges: CellRange[] = []): Sheet {
  const byPosition = new Map(cells.map((cell) => [`${cell.row}:${cell.col}`, cell]));
  return {
    name,
    cells,
    merges,
    cell: (row, col) => byPosition.get(`${row}:${col}`),
    mergeAt: (row, col) => merges.find((range) => range.top === row && range.left === col),
  };
}

/** `AB12` → `{ col: 28, row: 12 }`. */
export function parseCellReference(reference: string): { row: number; col: number } | null {
  const match = /^\$?([A-Z]{1,3})\$?(\d+)$/i.exec(reference);
  if (!match?.[1] || !match[2]) return null;
  const col = [...match[1].toUpperCase()].reduce(
    (total, letter) => total * 26 + letter.charCodeAt(0) - 64,
    0,
  );
  return { row: Number(match[2]), col };
}

/** `{ col: 28, row: 12 }` → `AB12`. */
export function cellReference(row: number, col: number): string {
  let letters = '';
  for (let rest = col; rest > 0; rest = Math.floor((rest - 1) / 26)) {
    letters = String.fromCharCode(65 + ((rest - 1) % 26)) + letters;
  }
  return `${letters}${row}`;
}

function readPart(zip: ZipArchive, path: string): XmlElement | null {
  const bytes = zip.read(path);
  return bytes ? parseXml(new TextDecoder().decode(bytes)) : null;
}

/** Text of a shared or inline string, leaving out phonetic runs (`rPh`). */
function stringText(item: XmlElement): string {
  const direct = childNamed(item, 't');
  if (direct) return direct.text;
  return childrenNamed(item, 'r')
    .map((run) => childNamed(run, 't')?.text ?? '')
    .join('');
}

function readSharedStrings(zip: ZipArchive): string[] {
  const part = readPart(zip, 'xl/sharedStrings.xml');
  return part ? childrenNamed(part, 'si').map(stringText) : [];
}

function rgbFill(rgb: string): CellFill | null {
  const hex = `#${rgb.slice(2).toUpperCase()}`;
  return hex === '#FFFFFF' ? null : { key: `rgb:${hex}`, color: hex };
}

function themeFill(
  index: string,
  tint: string | undefined,
  theme: (string | null)[],
): CellFill | null {
  const base = theme[Number(index)];
  const hex = base ? applyTint(base, Number(tint ?? 0)) : null;
  // Theme colour 0 is the sheet's own background: painting with it erases a bar.
  if (index === '0' || hex === '#FFFFFF') return null;
  return { key: `theme:${index}:${tint ?? 0}`, color: hex };
}

function resolveFill(color: XmlElement, theme: (string | null)[]): CellFill | null {
  const { rgb, theme: themeIndex, tint, indexed } = color.attributes;
  if (rgb && /^[0-9a-f]{8}$/i.test(rgb)) return rgbFill(rgb);
  if (themeIndex !== undefined) return themeFill(themeIndex, tint, theme);
  return indexed ? { key: `indexed:${indexed}`, color: null } : null;
}

/** Fill of every cell style (`cellXfs`), by style index. */
function readStyleFills(zip: ZipArchive): (CellFill | null)[] {
  const styles = readPart(zip, 'xl/styles.xml');
  if (!styles) return [];
  const theme = readThemeColors(readPart(zip, 'xl/theme/theme1.xml'));
  const fills = childrenNamed(childNamed(styles, 'fills') ?? styles, 'fill').map((fill) => {
    const pattern = childNamed(fill, 'patternFill');
    const color = pattern ? childNamed(pattern, 'fgColor') : undefined;
    return pattern?.attributes.patternType === 'solid' && color ? resolveFill(color, theme) : null;
  });
  const formats = childNamed(styles, 'cellXfs');
  return formats
    ? childrenNamed(formats, 'xf').map((xf) => fills[Number(xf.attributes.fillId ?? 0)] ?? null)
    : [];
}

type Context = { strings: string[]; fills: (CellFill | null)[] };

const RAW_VALUE: Record<string, (raw: string, strings: string[]) => CellValue> = {
  s: (raw, strings) => strings[Number(raw)] ?? null,
  b: (raw) => raw === '1',
  str: (raw) => raw,
  e: (raw) => raw,
  n: (raw) => {
    const number = Number(raw);
    return Number.isFinite(number) ? number : raw;
  },
};

function cellValue(cell: XmlElement, strings: string[]): CellValue {
  const type = cell.attributes.t ?? 'n';
  if (type === 'inlineStr') {
    const inline = childNamed(cell, 'is');
    return inline ? stringText(inline) : null;
  }
  const raw = childNamed(cell, 'v')?.text;
  const read = RAW_VALUE[type] ?? RAW_VALUE.n;
  return raw === undefined || !read ? null : read(raw, strings);
}

function readRow(row: XmlElement, context: Context): SheetCell[] {
  const rowNumber = Number(row.attributes.r ?? 0);
  let previousCol = 0;
  return childrenNamed(row, 'c').map((cell) => {
    const position = parseCellReference(cell.attributes.r ?? '');
    const col = position?.col ?? previousCol + 1;
    previousCol = col;
    return {
      row: position?.row ?? rowNumber,
      col,
      value: cellValue(cell, context.strings),
      fill: context.fills[Number(cell.attributes.s ?? 0)] ?? null,
    };
  });
}

function readMerges(worksheet: XmlElement): CellRange[] {
  const merges = childNamed(worksheet, 'mergeCells');
  if (!merges) return [];
  return childrenNamed(merges, 'mergeCell').flatMap((merge) => {
    const [from, to] = (merge.attributes.ref ?? '').split(':').map(parseCellReference);
    return from && to ? [{ top: from.row, left: from.col, bottom: to.row, right: to.col }] : [];
  });
}

function readSheet(zip: ZipArchive, path: string, name: string, context: Context): Sheet | null {
  const worksheet = readPart(zip, path);
  const data = worksheet ? childNamed(worksheet, 'sheetData') : undefined;
  if (!worksheet || !data) return null;
  const cells = childrenNamed(data, 'row').flatMap((row) => readRow(row, context));
  return createSheet(name, cells, readMerges(worksheet));
}

/** Paths of the worksheets in workbook order, resolved through the workbook's relationships. */
function sheetTargets(
  zip: ZipArchive,
  workbook: XmlElement,
  visibleOnly: boolean,
): { name: string; path: string }[] {
  const relations = readPart(zip, 'xl/_rels/workbook.xml.rels');
  const targets = new Map(
    (relations ? childrenNamed(relations, 'Relationship') : []).map((relation) => [
      relation.attributes.Id,
      relation.attributes.Target ?? '',
    ]),
  );
  const sheets = childNamed(workbook, 'sheets');
  return (sheets ? childrenNamed(sheets, 'sheet') : []).flatMap((sheet) => {
    if (visibleOnly && sheet.attributes.state && sheet.attributes.state !== 'visible') return [];
    const idKey = Object.keys(sheet.attributes).find((key) => key.endsWith(':id'));
    const target = idKey ? targets.get(sheet.attributes[idKey]) : undefined;
    if (!target) return [];
    const path = target.startsWith('/') ? target.slice(1) : `xl/${target}`;
    return [{ name: sheet.attributes.name ?? path, path }];
  });
}

function readWorkbookParts(data: Uint8Array, visibleOnly: boolean): Workbook {
  const zip = openZip(data);
  const workbook = readPart(zip, 'xl/workbook.xml');
  if (!workbook) throw new XlsxFormatError('missing xl/workbook.xml');
  const context = { strings: readSharedStrings(zip), fills: readStyleFills(zip) };
  const sheets = sheetTargets(zip, workbook, visibleOnly).flatMap(({ name, path }) => {
    const sheet = readSheet(zip, path, name, context);
    return sheet ? [sheet] : [];
  });
  return { sheets };
}

/**
 * Reads the worksheets of an .xlsx file: cell values (shared and inline strings, numbers,
 * booleans), solid fills and merged ranges. Formulas are read as their cached values.
 */
export function readWorkbook(data: Uint8Array, visibleOnly = false): Workbook {
  try {
    return readWorkbookParts(data, visibleOnly);
  } catch (error) {
    if (error instanceof ZipFormatError || error instanceof XmlFormatError) {
      throw new XlsxFormatError(error.message, { cause: error });
    }
    throw error;
  }
}
