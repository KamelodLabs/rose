import type { ExtractedSheet } from './legacy-sheet';
import { cellReference } from '@/shared/lib/xlsx';
import { simplify } from './catalog';
export type Location = { sheet: number; row: number; col: number };
export function loadSheets(data: string, format: string, signal: AbortSignal) {
  return new Promise<ExtractedSheet[]>((resolve, reject) => {
    const worker = new Worker(new URL('./legacy.worker.ts', import.meta.url), { type: 'module' });
    function finish(value: ExtractedSheet[] | null) {
      clearTimeout(timer);
      signal.removeEventListener('abort', abort);
      worker.terminate();
      if (value) resolve(value);
      else reject(Error('Lectura interrumpida'));
    }
    const abort = () => finish(null);
    const timer = setTimeout(abort, 20000);
    signal.addEventListener('abort', abort);
    worker.onmessage = (e: MessageEvent<ExtractedSheet[] | null>) => finish(e.data);
    worker.onerror = abort;
    worker.postMessage({ data, format });
  });
}
export function sheetCitation(sheets: ExtractedSheet[], terms: string[]) {
  for (const [sheet, source] of sheets.entries()) {
    const rows = new Map<number, ExtractedSheet['cells']>();
    for (const cell of source.cells) {
      if (cell.value === null) continue;
      if (!rows.has(cell.row)) rows.set(cell.row, []);
      rows.get(cell.row)!.push(cell);
    }
    for (const [row, cells] of rows) {
      const match = cells.map((c) => simplify(String(c.value)));
      if (!terms.every((t) => match.some((value) => value.includes(t)))) continue;
      const hits = cells.filter((_, i) => terms.some((t) => match[i]!.includes(t)));
      const excerpt = Array.from(new Set([...hits.slice(0, 12), ...cells.slice(0, 6)]))
        .sort((a, b) => a.col - b.col)
        .map((c) => cellReference(row, c.col) + ' · ' + String(c.value).slice(0, 200))
        .join('  /  ');
      return {
        location: { sheet, row, col: hits[0]!.col },
        title: source.name + ' · Fila ' + row,
        excerpt,
      };
    }
  }
}
