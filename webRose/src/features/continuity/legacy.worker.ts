import { legacySheet } from './legacy-sheet';
import { csvSheet } from './csv-sheet';
import { readWorkbook } from '@/shared/lib/xlsx';
function sheets(bytes: Uint8Array, format: string) {
  if (format === 'csv') return [csvSheet(bytes)];
  if (format === 'xlsx') return readWorkbook(bytes, true).sheets;
  return legacySheet(bytes);
}
self.onmessage = ({ data }: MessageEvent<{ data: string; format: string }>) => {
  try {
    const bytes = Uint8Array.from(atob(data.data), (c) => c.charCodeAt(0));
    self.postMessage(sheets(bytes, data.format).map(({ name, cells }) => ({ name, cells })));
  } catch {
    self.postMessage(null);
  }
};
