import { openPdf, textOf } from './pdf-document';
import type { PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/shared/ui/button';
function usePdf(data: string) {
  const [doc, set] = useState<PDFDocumentProxy | null>();
  useEffect(() => {
    let task: PDFDocumentLoadingTask | undefined;
    let closed = false;
    const controller = new AbortController();
    async function open() {
      task = await openPdf(data, controller.signal);
      if (!task) return;
      if (closed) {
        await task.destroy();
        return;
      }
      const doc = await task.promise;
      if (!closed) set(doc);
    }
    void open().catch(() => {
      if (!closed) set(null);
    });
    return () => {
      closed = true;
      controller.abort();
      void task?.destroy();
    };
  }, [data]);
  return doc;
}
export function scaleToFit(width: number, height: number, zoom: number) {
  return Math.min(
    (1400 * zoom) / width,
    Math.sqrt(10000000 / (width * height)),
    8192 / Math.max(width, height),
  );
}
function Page({ doc, num, zoom }: { doc: PDFDocumentProxy; num: number; zoom: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [text, set] = useState<string>();
  const [error, fail] = useState(false);
  useEffect(() => {
    let stop = false;
    let task: RenderTask | undefined;
    async function render() {
      const page = await doc.getPage(num);
      if (stop) return;
      const { width, height } = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: scaleToFit(width, height, zoom) });
      const canvas = ref.current!;
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      task = page.render({ canvas, viewport });
      await task.promise;
      const value = await textOf(page).catch(() => '');
      if (!stop) set(value);
    }
    void render().catch(() => {
      if (!stop) fail(true);
    });
    return () => {
      stop = true;
      task?.cancel();
    };
  }, [doc, num, zoom]);
  if (error)
    return (
      <p role="alert">No se pudo dibujar esta página. Descarga el original para consultarla.</p>
    );
  return (
    <>
      <div
        className="max-h-[57dvh] overflow-auto rounded-control border border-line bg-raised"
        tabIndex={0}
        role="region"
        aria-label={'Página ' + num}
      >
        <canvas ref={ref} className="block max-w-none" style={{ width: zoom * 100 + '%' }} />
      </div>
      {text === undefined ? (
        <p role="status">Leyendo página…</p>
      ) : text ? (
        <details>
          <summary className="cursor-pointer py-1">Texto de la página {num}</summary>
          <p className="max-h-36 overflow-auto select-text wrap-anywhere">{text}</p>
        </details>
      ) : (
        <p>Sin texto extraíble en esta página. Puedes ampliar la imagen.</p>
      )}
    </>
  );
}
type Reader = { doc: PDFDocumentProxy; go: (page: number) => void };
function Search({ doc, go }: Reader) {
  const [query, change] = useState('');
  const [result, show] = useState<number[]>([]);
  const [status, tell] = useState('');
  const request = useRef(0);
  useEffect(
    () => () => {
      request.current++;
    },
    [],
  );
  async function find() {
    const term = query.trim().toLocaleLowerCase();
    const id = ++request.current;
    show([]);
    const pages: number[] = [];
    let skipped = 0;
    for (let i = 1; i <= doc.numPages; i++) {
      if (id !== request.current) return;
      tell('Buscando en página ' + i + ' de ' + doc.numPages);
      try {
        const page = await doc.getPage(i);
        const value = await textOf(page);
        if (value.toLocaleLowerCase().includes(term)) pages.push(i);
      } catch {
        skipped++;
      }
    }
    if (id !== request.current) return;
    show(pages);
    tell(
      (pages.length ? 'Páginas con coincidencias' : 'Sin coincidencias en el texto disponible') +
        (skipped ? ' · Sin leer ' + skipped : ''),
    );
    if (pages[0]) go(pages[0]);
  }
  return (
    <>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void find();
        }}
      >
        <input
          type="search"
          className="min-w-0 flex-1 rounded-control border border-line bg-canvas p-2"
          aria-label="Buscar en el PDF"
          placeholder="Buscar en el PDF"
          value={query}
          onChange={(e) => {
            request.current++;
            change(e.target.value);
            tell('');
            show([]);
          }}
        />
        <Button size="sm" type="submit" disabled={!query.trim()}>
          Buscar
        </Button>
      </form>
      {status && (
        <div className="flex max-h-24 flex-wrap items-center gap-2 overflow-auto">
          <span role="status">{status}</span>
          {result.map((n) => (
            <Button key={n} variant="secondary" size="sm" onClick={() => go(n)}>
              {n}
            </Button>
          ))}
        </div>
      )}
    </>
  );
}
export function PdfReader({ data, initial = 1 }: { data: string; initial?: number }) {
  const doc = usePdf(data);
  const [num, go] = useState(initial);
  const [zoom, set] = useState(1);
  if (doc === undefined) return <p role="status">Abriendo PDF…</p>;
  if (!doc)
    return (
      <p role="alert">
        No se pudo abrir el PDF. Si está protegido, descarga el original y ábrelo con tu lector.
      </p>
    );
  return (
    <section className="grid w-[min(78vw,54rem)] grid-cols-1 gap-2 text-sm">
      <Search doc={doc} go={go} />
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" size="sm" disabled={num === 1} onClick={() => go(num - 1)}>
          Anterior
        </Button>
        <span aria-live="polite">
          {num} de {doc.numPages}
        </span>
        <Button
          variant="secondary"
          size="sm"
          disabled={num === doc.numPages}
          onClick={() => go(num + 1)}
        >
          Siguiente
        </Button>
        <select
          aria-label="Ampliación"
          className="ml-auto rounded-control border border-line bg-canvas p-2"
          value={zoom}
          onChange={(e) => set(Number(e.target.value))}
        >
          {[1, 1.5, 2, 3, 4].map((n) => (
            <option key={n} value={n}>
              {n === 1 ? 'Ajustar al ancho' : n * 100 + '%'}
            </option>
          ))}
        </select>
      </div>
      <Page key={num + '-' + zoom} num={num} zoom={zoom} doc={doc} />
    </section>
  );
}
