import { read, utils, type WorkSheet } from 'xlsx';
import type { SheetCell } from '@/shared/lib/xlsx';
export type ExtractedSheet = { name: string; cells: SheetCell[] };
function collect(sheet: WorkSheet, budget: { left: number }) {
  const cells: SheetCell[] = [];
  for (const key of Object.keys(sheet)) {
    if (!/^[A-Z]{1,3}[1-9]\d{0,4}$/.test(key)) continue;
    const cell = sheet[key]!;
    if (cell.t === 'e' || cell.v == null) continue;
    if (--budget.left < 0) throw Error();
    const { r, c } = utils.decode_cell(key);
    cells.push({ row: r + 1, col: c + 1, value: cell.v, fill: null });
  }
  return cells;
}
function parse(bytes: Uint8Array) {
  if (
    bytes.length > 10485760 ||
    ![208, 207, 17, 224, 161, 177, 26, 225].every((v, i) => bytes[i] === v)
  )
    throw Error();
  return read(bytes, {
    type: 'array',
    cellText: false,
    cellHTML: false,
    cellFormula: false,
    bookVBA: false,
    dense: false,
  });
}
export function legacySheet(bytes: Uint8Array): ExtractedSheet[] {
  const book = parse(bytes);
  const budget = { left: 100000 };
  const output: ExtractedSheet[] = [];
  for (const [i, name] of book.SheetNames.entries()) {
    const sheet = book.Sheets[name];
    if (!sheet || sheet['!type'] || book.Workbook?.Sheets?.[i]?.Hidden) continue;
    output.push({ name, cells: collect(sheet, budget) });
  }
  if (!output.length || budget.left === 100000) throw Error();
  return output;
}
