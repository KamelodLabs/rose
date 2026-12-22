import { useState, useMemo } from 'react';
import type { FileRef } from '@/shared/continuity/project';
import { concepts, reason, type Concept } from './bc3';
import { unitLabel } from '@/shared/continuity/display';
import { input, money } from './coordination';
import { usePage } from './window';
import { Button } from '@/shared/ui/button';
function read(file: FileRef) {
  try {
    return concepts(Uint8Array.from(atob(file.data), (c) => c.charCodeAt(0))).rows;
  } catch {
    return [];
  }
}
export type SourcePrice = { source: string; unit: string; price: number };
function conflict(row: Concept, unit: string) {
  if (reason(row)) return reason(row);
  if (unit && unitLabel(row.unit).toLowerCase() !== unitLabel(unit).toLowerCase())
    return 'Unidad distinta de ' + unitLabel(unit);
  return '';
}
function Choices({
  file,
  unit,
  pick,
}: {
  file: FileRef;
  unit: string;
  pick: (s: SourcePrice) => void;
}) {
  const rows = useMemo(() => read(file), [file]);
  const [query, find] = useState('');
  const hits = rows.filter((r) =>
    (r.code + ' ' + r.title).toLowerCase().includes(query.trim().toLowerCase()),
  );
  const page = usePage(hits, 'Páginas de conceptos', query);
  return (
    <div className="grid gap-2">
      <input
        type="search"
        className={input}
        aria-label="Buscar concepto"
        placeholder="Código o descripción"
        value={query}
        onChange={(e) => find(e.target.value)}
      />
      {page.controls}
      {!rows.length ? (
        <p>Sin conceptos legibles. Revisa el archivo original en Drive.</p>
      ) : (
        !hits.length && <p>No se encontraron conceptos.</p>
      )}
      <div className="max-h-72 overflow-auto">
        {page.items.map((row, index) => {
          const warning = conflict(row, unit);
          return (
            <div
              className="flex flex-wrap items-center gap-3 border-b border-line py-3"
              key={index}
            >
              <span className="grow">
                {row.code} · {row.title} · {row.unit}
              </span>
              {warning ? (
                <span className="text-muted">{warning}</span>
              ) : (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() =>
                    pick({
                      source: [
                        file.folder,
                        file.name,
                        'v' + (file.version ?? 1),
                        row.code,
                        row.title,
                      ]
                        .filter(Boolean)
                        .join(' · '),
                      price: row.price,
                      unit: unitLabel(row.unit),
                    })
                  }
                >
                  Usar {money(row.price)}
                </Button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
export function PricePicker({
  documents,
  unit,
  onPick,
}: {
  documents: FileRef[];
  unit: string;
  onPick: (s: SourcePrice) => void;
}) {
  const [open, toggle] = useState(false);
  const [index, select] = useState(0);
  const files = documents.filter((d) => /\.bc3$/i.test(d.name));
  const file = files[index] ?? files[0];
  if (!file) return null;
  return (
    <div className="grid w-full gap-3 text-sm">
      <button
        className="min-h-11 text-left underline"
        type="button"
        aria-expanded={open}
        onClick={() => toggle(!open)}
      >
        {open ? 'Cerrar catálogo' : 'Usar precio de Drive'}
      </button>
      {open && file && (
        <>
          <select
            className={input}
            aria-label="Catálogo BC3"
            value={index}
            onChange={(e) => select(Number(e.target.value))}
          >
            {files.map((f, i) => (
              <option key={i} value={i}>
                {f.folder} {f.name} · v{f.version ?? 1}
              </option>
            ))}
          </select>
          <Choices
            file={file}
            unit={unit}
            pick={(s) => {
              onPick(s);
              toggle(false);
            }}
          />
        </>
      )}
    </div>
  );
}
