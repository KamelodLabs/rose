import { readCsv } from '@rose/plan-review/csv';
import { createSheet } from '@/shared/lib/xlsx';
export function csvSheet(bytes: Uint8Array) {
  const { cells, separator } = readCsv(bytes);
  return createSheet('CSV · ' + separator, cells);
}
