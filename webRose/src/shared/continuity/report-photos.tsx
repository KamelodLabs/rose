'use client';
import { PhotoInk } from './photo-ink';
import { useRef, useState } from 'react';
import { AttachmentPhoto, fileURL } from './attachment';
import { displayDate, measure, reviewState } from './display';
import type { FieldReport, FileRef, Mark } from './project';

export type MarkEditor = { author: string; save: (file: FileRef, marks: Mark[]) => void };
function PhotoCanvas({ file, editor }: { file: FileRef; editor?: MarkEditor }) {
  const [ratio, setRatio] = useState(0);
  const [drawing, draw] = useState(false);
  const [hidden, hide] = useState(false);
  const marks = file.marks ?? [];
  function add(points: Mark['points']) {
    if (editor && marks.length < 48)
      editor.save(file, [
        ...marks,
        { author: editor.author, date: new Date().toISOString(), points },
      ]);
  }

  const [zoom, set] = useState(1);
  const [failed, fail] = useState(false);
  const viewport = useRef<HTMLDivElement>(null);
  function resize(value: number) {
    const frame = viewport.current;
    if (!frame) return;
    const x = (frame.scrollLeft + frame.clientWidth / 2) / zoom;
    const y = (frame.scrollTop + frame.clientHeight / 2) / zoom;
    set(value);
    requestAnimationFrame(() => {
      frame.scrollLeft = x * value - frame.clientWidth / 2;
      frame.scrollTop = y * value - frame.clientHeight / 2;
    });
  }
  return (
    <div className="grid min-h-0 min-w-0 grid-rows-[1fr_auto] bg-raised">
      <div
        ref={viewport}
        role="region"
        tabIndex={0}
        aria-label="Fotografía"
        className="min-h-0 overflow-auto"
      >
        {failed ? (
          <p role="alert" className="p-6">
            No se pudo mostrar la imagen. Descarga el original para abrirlo en otro visor.
          </p>
        ) : (
          <div
            style={{
              position: 'relative',
              containerType: 'size',
              width: zoom * 100 + '%',
              height: zoom * 100 + '%',
            }}
            onDoubleClick={() => !drawing && resize(zoom === 1 ? 2 : 1)}
          >
            <AttachmentPhoto
              file={file}
              onSize={setRatio}
              alt="Vista ampliada"
              className="h-full w-full max-w-none object-contain"
              onError={() => fail(true)}
            />
            {!!ratio && !hidden && (
              <PhotoInk ratio={ratio} marks={marks} draw={drawing ? add : undefined} />
            )}
          </div>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-center gap-1 border-t border-line bg-canvas p-2 text-sm">
        {!failed && (
          <InkTools
            editor={editor}
            marks={marks}
            drawing={drawing}
            hidden={hidden}
            draw={draw}
            hide={hide}
            file={file}
          />
        )}
        <button
          type="button"
          className="size-10 rounded-control hover:bg-raised disabled:opacity-40"
          disabled={zoom === 1 || failed}
          aria-label="Alejar"
          onClick={() => resize(zoom - 1)}
        >
          −
        </button>
        <button type="button" className="min-h-10 px-3" onClick={() => resize(1)}>
          {zoom === 1 ? 'Ajustada' : zoom + '× · Ajustar'}
        </button>
        <button
          type="button"
          className="size-10 rounded-control hover:bg-raised disabled:opacity-40"
          disabled={zoom === 4 || failed}
          aria-label="Acercar"
          onClick={() => resize(zoom + 1)}
        >
          +
        </button>
      </div>
    </div>
  );
}

function hint(count: number) {
  return count === 48
    ? 'Límite de 48 trazos'
    : 'Toca para rodear o arrastra para dibujar · Guardado automático';
}
function InkTools({
  editor,
  marks,
  drawing,
  hidden,
  draw,
  hide,
  file,
}: {
  editor?: MarkEditor;
  marks: Mark[];
  drawing: boolean;
  hidden: boolean;
  draw: (v: boolean) => void;
  hide: (v: boolean) => void;
  file: FileRef;
}) {
  return (
    <>
      {editor && (
        <button
          type="button"
          className="min-h-11 rounded-control px-3 aria-pressed:bg-primary aria-pressed:text-on-primary"
          aria-pressed={drawing}
          onClick={() => {
            hide(false);
            draw(!drawing);
          }}
        >
          {drawing ? 'Terminar' : 'Marcar'}
        </button>
      )}
      {drawing && editor && (
        <button
          type="button"
          className="min-h-11 px-2 disabled:opacity-40"
          disabled={marks.at(-1)?.author !== editor.author}
          onClick={() => editor.save(file, marks.slice(0, -1))}
        >
          Deshacer
        </button>
      )}
      {!drawing && marks.length > 0 && (
        <button type="button" className="min-h-11 px-2" onClick={() => hide(!hidden)}>
          {hidden ? 'Ver marcas' : 'Ver original'}
        </button>
      )}
      {drawing && (
        <span className="order-last w-full text-center text-xs" role="status">
          {hint(marks.length)}
        </span>
      )}
    </>
  );
}
export function ReportPhotos({
  editor,
  report,
  compact = false,
  tile,
}: {
  report: FieldReport;
  compact?: boolean;
  tile?: number;
  editor?: MarkEditor;
}) {
  const photos = report.files.filter((f) => f.image);
  const [position, choose] = useState<number | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const first = photos[tile ?? 0];
  if (!first) return null;
  const index = Math.min(position ?? 0, photos.length - 1);
  const file = photos[index]!;
  function move(delta: number) {
    choose(Math.max(0, Math.min(photos.length - 1, index + delta)));
  }
  return (
    <>
      <PhotoTrigger
        tile={tile}
        title={report.title}
        count={photos.length}
        first={first}
        compact={compact}
        open={() => {
          choose(tile ?? 0);
          dialog.current?.showModal();
        }}
      />
      <dialog
        ref={dialog}
        aria-label={'Fotografías de ' + report.title}
        className="m-auto h-[92dvh] max-h-[96dvh] w-[min(94vw,78rem)] max-w-[96vw] rounded-panel bg-canvas text-ink backdrop:bg-black/60"
        onClose={() => choose(null)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
            e.preventDefault();
            move(e.key === 'ArrowRight' ? 1 : -1);
          }
        }}
      >
        {position !== null && (
          <div className="grid h-full grid-rows-[auto_minmax(0,1fr)]">
            <header className="flex items-center gap-3 border-b border-line px-4 py-2">
              <strong className="min-w-0 flex-1 truncate">
                {report.title} · {measure(report)}
              </strong>
              <span className="text-sm tabular-nums" aria-live="polite">
                {index + 1} de {photos.length}
              </span>
              <button
                type="button"
                onClick={() => dialog.current?.close()}
                className="min-h-10 rounded-control border border-line px-3 text-sm"
              >
                Cerrar
              </button>
            </header>
            <div className="grid min-h-0 grid-rows-[minmax(0,1fr)_auto] md:grid-cols-[minmax(0,1fr)_18rem] md:grid-rows-1">
              <PhotoCanvas editor={editor} key={index} file={file} />
              <aside className="grid max-h-[28dvh] content-start gap-3 overflow-auto border-line p-4 text-sm md:max-h-none md:border-l">
                {photos.length > 1 && (
                  <div className="flex gap-2 overflow-x-auto">
                    {photos.map((f, i) => (
                      <button
                        type="button"
                        key={i}
                        aria-label={'Foto ' + (i + 1)}
                        aria-pressed={index === i}
                        className="shrink-0 rounded-control border-2 border-transparent p-1 aria-pressed:border-primary"
                        onClick={() => choose(i)}
                      >
                        <AttachmentPhoto alt="" file={f} className="size-12 object-cover" />
                      </button>
                    ))}
                  </div>
                )}
                <strong>{reviewState(report)}</strong>
                <p className="text-muted">
                  {[report.authorName, displayDate(report.date)].filter(Boolean).join(' · ')}
                </p>
                <p className="whitespace-pre-wrap break-words">{report.note}</p>
                <a
                  className="border-t border-line pt-3 font-medium underline"
                  download={file.name}
                  href={fileURL(file)}
                >
                  Descargar original
                </a>
                <span className="break-all text-xs text-muted">{file.name}</span>
              </aside>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}
function PhotoTrigger({
  tile,
  title,
  count,
  first,
  compact,
  open,
}: {
  tile: number | undefined;
  title: string;
  count: number;
  first: FileRef;
  compact: boolean;
  open: () => void;
}) {
  return (
    <button
      type="button"
      className={
        tile !== undefined
          ? 'relative block w-full overflow-hidden rounded-control bg-raised'
          : compact
            ? 'relative shrink-0'
            : 'relative w-full overflow-hidden rounded-control bg-raised'
      }
      aria-label={
        tile !== undefined
          ? 'Ver ' + first.name + ' · ' + title
          : 'Ver fotos de ' + title + ' · ' + count
      }
      onClick={() => {
        open();
      }}
    >
      <AttachmentPhoto
        file={first}
        className={
          tile !== undefined
            ? 'aspect-[4/3] w-full object-cover'
            : compact
              ? 'h-14 w-16 rounded-control object-cover'
              : 'h-48 w-full object-contain'
        }
      />
      {tile === undefined && count > 1 && (
        <span className="absolute right-1 bottom-1 rounded-control bg-ink px-2 py-1 text-xs text-canvas">
          +{count - 1}
        </span>
      )}
    </button>
  );
}
