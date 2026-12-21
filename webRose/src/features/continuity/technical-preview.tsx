import { csvSheet } from './csv-sheet';
import { Media, mediaType } from './media';
import { IfcView } from './ifc-view';
import { readPackage, type DocumentIndex } from './package-reader';
import { DwgView, DxfView } from './drawing-view';
import { drawing, dwg, revit } from './drawing';
import { loadSheets, type Location } from './sheet-citation';
import { useMemo, useState, useEffect } from 'react';
import { createSheet, cellReference, readWorkbook, type Sheet } from '@/shared/lib/xlsx';
import type { FileRef } from '@/shared/continuity/project';
import { technical } from './formats';
import { usePage } from './window';

function inspect(file: FileRef) {
  try {
    const format = technical(file.name);
    if (['docx', 'bcf', 'bcfzip', 'zip', 'bc3', 'xer', 'xml'].includes(format))
      return {
        document: readPackage(
          format,
          Uint8Array.from(atob(file.data), (c) => c.charCodeAt(0)),
        ),
      };
    if (format === 'rvt') return { dwg: revit(file.data) };
    if (format === 'dwg') return { dwg: dwg(file.data) };
    if (format === 'dxf') return { dxf: drawing(file.data) };
    if (format === 'xlsx')
      return readWorkbook(
        Uint8Array.from(atob(file.data), (c) => c.charCodeAt(0)),
        true,
      ).sheets;
    if (format === 'csv')
      return [csvSheet(Uint8Array.from(atob(file.data), (c) => c.charCodeAt(0)))];
    return unsupported(format);
  } catch (error) {
    return issue(technical(file.name), error);
  }
}
function issue(format: string, error: unknown) {
  if (format === 'csv')
    return (
      (error instanceof TypeError
        ? 'Usa una copia CSV en UTF-8'
        : error instanceof Error
          ? error.message
          : 'No se pudo leer el CSV') + '. Descarga el original para consultarlo.'
    );
  if (format === 'dxf' && error instanceof Error)
    return error.message + '. Descarga el original y ábrelo en un visor CAD.';
  return 'No se pudo leer el archivo. Conservamos el original para que puedas recuperarlo.';
}
function tableData(sheet: Sheet | undefined, query: string) {
  const populated = sheet?.cells.filter((c) => c.value !== null) ?? [];
  const rows = new Set<number>(),
    columns = new Set<number>();
  const term = query.trim().toLocaleLowerCase();
  for (const c of populated) {
    if (String(c.value).toLocaleLowerCase().includes(term)) rows.add(c.row);
    columns.add(c.col);
  }
  return {
    count: populated.length,
    rows: Array.from(rows).sort((a, b) => a - b),
    columns: Array.from(columns).sort((a, b) => a - b),
  };
}
function display(value: unknown) {
  return typeof value === 'number'
    ? value.toLocaleString('es-MX', { maximumFractionDigits: 8 })
    : String(value ?? '');
}
function Grid({ sheet, rows, columns }: { sheet: Sheet; rows: number[]; columns: number[] }) {
  return (
    <div
      className="max-h-[56dvh] min-w-0 overflow-auto rounded-control border border-line"
      tabIndex={0}
      role="region"
      aria-label="Valores del libro"
    >
      <table className="w-full border-separate border-spacing-0 text-left text-sm tabular-nums">
        <thead className="sticky top-0 z-10 bg-raised">
          <tr>
            <th className="sticky left-0 min-w-12 bg-raised p-2">Fila</th>
            {columns.map((col) => (
              <th
                className="min-w-28 border-l border-line p-2"
                style={{ minWidth: col === columns[0] ? 240 : 112 }}
                key={col}
              >
                {cellReference(1, col).slice(0, -1)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row} className="hover:bg-raised">
              <th
                scope="row"
                className="sticky left-0 border-t border-line bg-canvas p-2 text-muted"
              >
                {row}
              </th>
              {columns.map((col) => (
                <td
                  key={col}
                  className="max-w-64 border-l border-t border-line p-2 align-top wrap-anywhere"
                  title={cellReference(row, col)}
                >
                  {display(sheet.cell(row, col)?.value)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
function SheetReader({ sheets, location }: { sheets: Sheet[]; location?: Location }) {
  const [index, select] = useState(location?.sheet ?? 0);
  const [focus, focusRow] = useState(location?.row);
  const [query, set] = useState('');
  const sheet = sheets[index];
  const { rows, columns, count } = useMemo(() => tableData(sheet, query), [sheet, query]);
  const [start, move] = useState(
    () => Math.floor(Math.max(0, columns.indexOf(location?.col ?? 1)) / 32) * 32,
  );
  const offset = start < columns.length ? start : 0;
  const page = usePage(
    focus ? rows.filter((r) => r === focus) : rows,
    'Celdas del libro',
    JSON.stringify([index, query]),
  );
  return (
    <section className="grid grid-cols-1 gap-3">
      <div className="flex flex-wrap gap-2">
        <select
          aria-label="Hoja de cálculo"
          value={index}
          onChange={(e) => {
            focusRow(undefined);
            select(Number(e.target.value));
            move(0);
          }}
          className="max-w-full rounded-control border border-line bg-canvas p-2"
        >
          {sheets.map((s, i) => (
            <option key={s.name} value={i}>
              {s.name}
            </option>
          ))}
        </select>
        <input
          type="search"
          aria-label="Buscar valor"
          placeholder="Buscar valor"
          value={query}
          onChange={(e) => {
            focusRow(undefined);
            set(e.target.value);
          }}
          className="min-w-0 flex-1 rounded-control border border-line bg-canvas p-2"
        />
      </div>
      {focus ? (
        <button
          type="button"
          className="text-left underline"
          onClick={() => {
            focusRow(undefined);
            move(0);
          }}
        >
          Fila {focus} · Mostrar toda la hoja
        </button>
      ) : (
        <SheetCount rows={rows.length} count={count} />
      )}
      {columns.length > 32 && (
        <div className="flex gap-3">
          <button
            type="button"
            className="rounded-control border border-line px-3 py-2 disabled:opacity-50"
            disabled={!offset}
            onClick={() => move(offset - 32)}
          >
            Columnas anteriores
          </button>
          <button
            type="button"
            className="rounded-control border border-line px-3 py-2 disabled:opacity-50"
            disabled={offset + 32 >= columns.length}
            onClick={() => move(offset + 32)}
          >
            Columnas siguientes
          </button>
        </div>
      )}
      {page.controls}
      {sheet && rows.length > 0 ? (
        <Grid sheet={sheet} rows={page.items} columns={columns.slice(offset, offset + 32)} />
      ) : (
        <p>Sin coincidencias.</p>
      )}
    </section>
  );
}
export function TechnicalPreview({ file, location }: { file: FileRef; location?: Location }) {
  const data = useMemo(() => inspect(file), [file]);
  const type = mediaType(technical(file.name));
  if (type) return <Media file={file} type={type} />;
  if (technical(file.name) === 'xls') return <Legacy location={location} data={file.data} />;
  if (technical(file.name) === 'ifc')
    return (
      <div className="w-[min(76vw,54rem)] text-sm">
        <IfcView data={file.data} />
      </div>
    );
  return (
    <div className="w-[min(76vw,48rem)] text-sm">
      {typeof data === 'string' ? (
        <p>{data}</p>
      ) : Array.isArray(data) ? (
        <SheetReader location={location} sheets={data} />
      ) : data.document ? (
        <DocumentReader index={data.document} />
      ) : 'dwg' in data ? (
        <DwgView item={data.dwg} format={technical(file.name).toUpperCase()} />
      ) : data.dxf ? (
        <DxfView plan={data.dxf} />
      ) : (
        <p>No se pudo leer el plano. Descarga el original para abrirlo en un visor CAD.</p>
      )}
    </div>
  );
}

function DocumentReader({ index }: { index: DocumentIndex }) {
  const [query, setQuery] = useState('');
  const rows = index.sections.filter((row) =>
    [row.title, row.detail, row.body].join(' ').toLowerCase().includes(query.trim().toLowerCase()),
  );
  const page = usePage(rows, 'Páginas del documento', query);
  return (
    <section className="grid min-w-0 gap-3">
      <p>{index.caption}</p>
      <input
        type="search"
        className="min-w-0 rounded-control border border-line bg-canvas p-2"
        placeholder="Buscar en el documento"
        aria-label="Buscar en el documento"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <p role="status">
        {rows.length} de {index.sections.length}{' '}
        {index.sections.length === 1 ? 'resultado' : 'resultados'}
      </p>
      {page.controls}
      <div
        className="max-h-[48dvh] overflow-auto rounded-control border border-line p-4 wrap-anywhere"
        tabIndex={0}
        role="region"
        aria-label="Contenido del documento"
      >
        {!rows.length && (
          <p>
            {index.sections.length ? 'Sin coincidencias.' : 'Sin contenido de texto disponible.'}
          </p>
        )}
        {page.items.map((row, i) => (
          <div className="border-b border-line py-3 last:border-0" key={i}>
            <h3 className="font-semibold">{row.title}</h3>
            {row.detail && <p className="text-xs text-muted">{row.detail}</p>}
            <p className="mt-1 whitespace-pre-wrap">{row.body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function unsupported(format: string) {
  if (format === 'mpp')
    return 'Archivo MPP conservado. Para consultar las actividades, guarda una copia XML en Microsoft Project y ábrela aquí o impórtala en Programa.';
  return (
    'Original ' +
    format.toUpperCase() +
    ' guardado sin vista previa. Descárgalo para abrirlo en una aplicación compatible.'
  );
}

function Legacy({ data, location }: { data: string; location?: Location }) {
  const [result, set] = useState<Sheet[] | null>();
  useEffect(() => {
    const controller = new AbortController();
    void loadSheets(data, 'xls', controller.signal)
      .then((value) => set(value.map((s) => createSheet(s.name, s.cells))))
      .catch(() => {
        if (!controller.signal.aborted) set(null);
      });
    return () => controller.abort();
  }, [data]);
  if (result === undefined) return <p role="status">Abriendo libro XLS…</p>;
  if (!result)
    return (
      <p className="max-w-md">
        No se pudieron leer valores en hojas visibles. Descarga el original o guarda una copia XLSX.
        El lector XLS admite hasta 100 000 valores.
      </p>
    );
  return (
    <section className="grid w-[min(76vw,48rem)] gap-3 text-sm">
      <p>XLS · Valores guardados de hojas visibles, sin formato ni celdas de error.</p>
      <SheetReader location={location} sheets={result} />
    </section>
  );
}
function SheetCount({ rows, count }: { rows: number; count: number }) {
  return (
    <p role="status">
      {rows === 1 ? '1 fila visible' : rows + ' filas visibles'} ·{' '}
      {count === 1 ? '1 celda con valor' : count + ' celdas con valor'} · Sin recalcular fórmulas.
    </p>
  );
}
