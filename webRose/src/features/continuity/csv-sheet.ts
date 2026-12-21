import { createSheet, type SheetCell } from '@/shared/lib/xlsx';
function delimiter(text: string) {
  const header = text.split('\n', 1)[0]!.replace(/"[^"]*"/g, '');
  return [',', ';', '\t'].sort((a, b) => header.split(b).length - header.split(a).length)[0]!;
}
function decode(bytes: Uint8Array) {
  if (bytes.length > 4194304) throw Error('La tabla supera los 4 MB');
  const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes).replace(/\r\n?/g, '\n');
  if (text.includes('\0')) throw Error('Se requiere un CSV en UTF-8');
  return text;
}
export function csvSheet(bytes: Uint8Array) {
  const text = decode(bytes);
  const sep = delimiter(text);
  const pattern = new RegExp('(?:"((?:[^"]|"")*)"|([^"\\n' + sep + ']*))(' + sep + '|\\n|$)', 'y');
  const cells: SheetCell[] = [];
  let row = 1,
    col = 1;
  while (pattern.lastIndex < text.length) {
    const match = pattern.exec(text);
    if (!match) throw Error('Comillas no válidas en la fila ' + row);
    const value = match[1]?.replaceAll('""', '"') ?? match[2]!;
    if (value) cells.push({ row, col, value, fill: null });
    if (cells.length > 100000 || col > 16384)
      throw Error('El CSV supera 100 000 valores o 16 384 columnas');
    if (match[3] === sep) col++;
    else {
      row++;
      col = 1;
    }
  }
  if (!cells.length) throw Error('El CSV no contiene valores');
  return createSheet(
    'CSV · ' + { ',': 'Coma', ';': 'Punto y coma', '\t': 'Tabulación' }[sep],
    cells,
  );
}
