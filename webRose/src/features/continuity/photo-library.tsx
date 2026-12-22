import { useState, useRef, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { ReportPhotos, type MarkEditor } from '@/shared/continuity/report-photos';
import { PhotoInk } from '@/shared/continuity/photo-ink';
import { AttachmentPhoto } from '@/shared/continuity/attachment';
import type { SharedProject, FieldReport, FileRef } from '@/shared/continuity/project';
import { displayDate, reviewState } from '@/shared/continuity/display';
import { Button } from '@/shared/ui/button';
import { usePage } from './window';
type Shot = { file: FileRef; report: FieldReport; key: string; index: number };
type Props = {
  keys: string[];
  set: React.Dispatch<React.SetStateAction<string[]>>;
  project: SharedProject;
  records: FieldReport[];
  editor: (r: FieldReport) => MarkEditor | undefined;
};
function shots(rows: FieldReport[]) {
  return rows.flatMap((report) =>
    report.files
      .filter((f) => f.image)
      .map((file, index) => ({
        file,
        report,
        index,
        key: JSON.stringify([report.id, index, file.name, file.added]),
      })),
  );
}
function day(shot: Shot) {
  const s = shot.report.date;
  return displayDate(s.length === 10 ? s : new Date(s).toLocaleDateString('sv-SE'));
}
function ProofPhoto({
  file,
  marked,
  ready,
  failed,
}: {
  file: FileRef;
  marked: boolean;
  ready: () => void;
  failed: () => void;
}) {
  const [ratio, size] = useState(0);
  const marks = marked ? file.marks : undefined;
  return (
    <div className="relative h-64 w-full" style={{ containerType: 'size' }}>
      <AttachmentPhoto
        file={file}
        onSize={(value) => {
          size(value);
          ready();
        }}
        onError={failed}
        className="h-full w-full object-contain"
      />
      {!!ratio && !!marks?.length && <PhotoInk ratio={ratio} marks={marks} />}
    </div>
  );
}

function MarkChoice({
  count,
  checked,
  toggle,
}: {
  count: number;
  checked: boolean;
  toggle: (value: boolean) => void;
}) {
  if (!count) return null;
  return (
    <label className="flex min-h-11 items-center gap-2 text-sm">
      <input
        className="size-5 accent-primary"
        type="checkbox"
        checked={checked}
        onChange={(e) => toggle(e.target.checked)}
      />
      Incluir marcas en {count} {count === 1 ? 'foto' : 'fotos'}
    </label>
  );
}
function PrintView({
  selected,
  name,
  close,
}: {
  selected: Shot[];
  name: string;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [failed, fail] = useState(false);
  const [title, set] = useState('Informe fotográfico');
  const [loaded, count] = useState(new Set<string>());
  const [marked, toggle] = useState(false);
  const annotated = selected.filter(({ file }) => file.marks?.length).length;
  const ready = selected.every(({ key }) => loaded.has(key));
  return createPortal(
    <dialog
      ref={(node) => {
        ref.current = node;
        if (node && !node.open) node.showModal();
      }}
      onClose={close}
      className="photo-proof m-auto max-h-[92dvh] w-[min(94vw,54rem)] rounded-panel bg-canvas text-ink backdrop:bg-black/60"
    >
      <div className="sticky top-0 z-10 flex flex-wrap items-center gap-3 border-b border-line bg-canvas p-4 print:hidden">
        <input
          aria-label="Título del informe"
          className="min-w-0 basis-full sm:flex-1 rounded-control border border-line bg-canvas p-2"
          value={title}
          onChange={(e) => set(e.target.value)}
          maxLength={100}
        />
        <Button
          size="sm"
          disabled={failed || !ready || !title.trim()}
          onClick={() => window.print()}
        >
          Imprimir o guardar PDF
        </Button>
        <Button variant="secondary" size="sm" onClick={() => ref.current?.close()}>
          Cerrar
        </Button>
        <MarkChoice count={annotated} checked={marked} toggle={toggle} />
        {failed && (
          <p role="alert">Hay imágenes sin cargar. Retíralas de la selección para imprimir.</p>
        )}
      </div>
      <div className="space-y-5 p-6">
        <header>
          <h2 className="text-xl font-semibold wrap-anywhere">{title}</h2>
          <p>
            {name} · {selected.length} {selected.length === 1 ? 'foto' : 'fotos'} ·{' '}
            {marked && annotated ? 'Con marcas' : 'Originales sin marcas'}
          </p>
        </header>
        {selected.map(({ key, file, report }, i) => (
          <figure
            key={key}
            className="grid break-inside-avoid gap-4 border-t border-line py-4 sm:grid-cols-2"
          >
            <ProofPhoto
              file={file}
              marked={marked}
              ready={() => count((prev) => new Set(prev).add(key))}
              failed={() => fail(true)}
            />
            <figcaption className="space-y-2 text-sm wrap-anywhere">
              <strong>
                {i + 1}. {report.title}
              </strong>
              {marked && !!file.marks?.length && (
                <p>Marcas de {Array.from(new Set(file.marks.map((m) => m.author))).join(', ')}</p>
              )}
              <p>{report.note}</p>
              <p>
                {displayDate(report.date)} · {report.authorName || 'Sin autor'}
              </p>
              <p>
                {reviewState(report)} · {file.name}
              </p>
              <p>Registro {report.id}</p>
            </figcaption>
          </figure>
        ))}
      </div>
    </dialog>,
    document.body,
  );
}
function Tile({
  shot,
  editor,
  checked,
  toggle,
}: {
  shot: Shot;
  editor: Props['editor'];
  checked: boolean;
  toggle: () => void;
}) {
  const { report, file, index } = shot;
  return (
    <article className="relative min-w-0">
      <ReportPhotos report={report} tile={index} editor={editor(report)} />
      <label className="absolute top-0 left-0 grid size-11 cursor-pointer place-items-center">
        <input
          className="size-5 cursor-pointer rounded-control accent-primary outline-2 outline-white"
          type="checkbox"
          checked={checked}
          onChange={toggle}
          aria-label={'Seleccionar ' + file.name}
        />
      </label>
      <a className="mt-2 block truncate text-sm font-medium hover:underline" href={'#' + report.id}>
        {report.title} ↗
      </a>
      <p className="truncate text-xs text-muted">
        {report.authorName || 'Sin autor'} · {reviewState(report)}
        {file.marks?.length ? ' · Con marcas' : ''}
      </p>
    </article>
  );
}
export function PhotoLibrary({ project, records, editor, keys, set }: Props) {
  const [preview, show] = useState(false);
  const items = useMemo(() => shots(records), [records]);
  const selected = useMemo(() => {
    if (!keys.length) return [];
    const all = new Map(shots(project.reports).map((s) => [s.key, s]));
    return keys.flatMap((k) => all.get(k) ?? []);
  }, [project.reports, keys]);
  const page = usePage(items, 'Páginas de fotografías', items[0]?.key ?? '');
  const groups = new Map<string, Shot[]>();
  for (const shot of page.items) {
    const date = day(shot);
    groups.set(date, [...(groups.get(date) ?? []), shot]);
  }
  return (
    <>
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <span className="mr-auto">
          {items.length} {items.length === 1 ? 'foto' : 'fotos'} · Por fecha de registro
        </span>
        {selected.length > 0 && (
          <>
            <span role="status">{selected.length} en selección</span>
            <button type="button" className="min-h-10 underline" onClick={() => set([])}>
              Limpiar selección
            </button>
            <Button size="sm" onClick={() => show(true)}>
              Preparar informe
            </Button>
          </>
        )}
      </div>
      {page.controls}
      {!items.length && (
        <p>Sin fotos en estos registros. Consulta Reportes para ver notas o documentos.</p>
      )}
      {Array.from(groups, ([date, group]) => (
        <section key={date} className="space-y-3">
          <h3 className="font-semibold">{date}</h3>
          <div className="grid grid-cols-2 gap-x-3 gap-y-5 md:grid-cols-3 xl:grid-cols-4">
            {group.map((shot) => (
              <Tile
                key={shot.key}
                shot={shot}
                editor={editor}
                checked={keys.includes(shot.key)}
                toggle={() =>
                  set((prev) =>
                    prev.includes(shot.key)
                      ? prev.filter((k) => k !== shot.key)
                      : [...prev, shot.key],
                  )
                }
              />
            ))}
          </div>
        </section>
      ))}
      {preview && <PrintView selected={selected} close={() => show(false)} name={project.name} />}
    </>
  );
}
