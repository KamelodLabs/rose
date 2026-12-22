import type { PDFPageProxy } from 'pdfjs-dist';
import { simplify } from './catalog';
export async function openPdf(data: string, signal: AbortSignal) {
  const pdf = await import('pdfjs-dist');
  if (signal.aborted) return;
  pdf.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.min.mjs',
    import.meta.url,
  ).href;
  return pdf.getDocument({
    data: Uint8Array.from(atob(data), (c) => c.charCodeAt(0)),
    useWorkerFetch: false,
    useWasm: false,
    enableXfa: false,
    maxImageSize: 32000000,
  });
}
export async function textOf(page: PDFPageProxy) {
  const content = await page.getTextContent();
  return content.items
    .map((item) => ('str' in item ? item.str : ''))
    .join(' ')
    .trim();
}

export async function citation(data: string, terms: string[], signal: AbortSignal) {
  const task = await openPdf(data, signal);
  if (!task) return;
  let readable = false;
  try {
    const doc = await task.promise;
    for (let n = 1; n <= doc.numPages && !signal.aborted; n++) {
      const page = await doc.getPage(n);
      const text = await textOf(page);
      if (!text) continue;
      readable = true;
      const simple = simplify(text);
      if (!terms.every((t) => simple.includes(t))) continue;
      const start = Math.max(0, simple.indexOf(terms[0]!) - 120);
      return {
        pageNumber: n,
        title: 'Página ' + n,
        excerpt:
          (start ? '…' : '') +
          text.slice(start, start + 550) +
          (text.length > start + 550 ? '…' : ''),
      };
    }
    if (!readable) throw Error('Sin texto');
  } finally {
    await task.destroy();
  }
}
