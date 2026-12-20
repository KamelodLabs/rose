'use client';
import { useLocalPlan } from './local-plan';
import { useState } from 'react';
import type { Workspace } from '../journal';
import { useShelf, stamp, date, text, uuid } from './shelf';
import { useTeam } from './team';
import { useEntries } from '../desk';

import { summary, useFinance, type Line, type Estimate } from './ledger';
type Book = ReturnType<typeof useFinance>;
function Header({ book }: { book: Book }) {
  const {
    money,
    total: { budget, earned, cost },
  } = book;
  return (
    <article>
      <h2>Presupuesto · {book.data.currency}</h2>
      <div className="grid gap-4 sm:grid-cols-3">
        {(
          [
            ['Contratado', budget],
            ['Estimado aprobado', earned],
            ['Costo real aprobado', cost],
          ] as const
        ).map(([label, value]) => (
          <div key={label}>
            <p>{label}</p>
            <strong className="font-display text-2xl tabular-nums">{money(value)}</strong>
          </div>
        ))}
      </div>
      <p>Avance financiero · {budget ? Math.round((earned / budget) * 100) : 0}%</p>
      <progress
        aria-label="Avance financiero"
        max={budget || 1}
        value={earned}
        className="w-full"
      />
      <p>
        {cost > earned ? 'Exceso de costo' : 'Margen sobre lo estimado'} ·{' '}
        {money(Math.abs(earned - cost))}
      </p>
    </article>
  );
}
function Catalog({ book, work }: { book: Book; work: Workspace }) {
  const { data, write } = book;
  const units = useShelf('profile', { units: 'Métrico' }).data.units;
  return (
    <article>
      <h2>Catálogo de conceptos</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const row = {
            id: uuid(),
            name: text(f, 'name'),
            quantity: Number(f.get('qty')),
            price: Number(f.get('price')),
            unit: text(f, 'unit'),
            activity: text(f, 'activity'),
            entries: [],
          };
          if (
            row.name &&
            write({ currency: text(f, 'currency') || data.currency, lines: [row, ...data.lines] })
          )
            e.currentTarget.reset();
        }}
      >
        <label>
          Moneda
          <select
            name="currency"
            disabled={!!data.lines.length}
            value={data.currency}
            onChange={(e) => write({ ...data, currency: e.target.value })}
          >
            <option>MXN</option>
            <option>USD</option>
            <option>EUR</option>
          </select>
        </label>
        <label>
          Actividad
          <select name="activity">
            <option value="">General</option>
            {work.activities.map((a, i) => (
              <option key={i} value={JSON.stringify([a.program, a.name])}>
                {a.name} · {a.program}
              </option>
            ))}
          </select>
        </label>
        <label>
          Concepto
          <input required name="name" maxLength={130} />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label>
            Volumen
            <input name="qty" type="number" min=".001" max="100000000" step=".001" required />
          </label>
          <label>
            Unidad
            <input
              name="unit"
              required
              maxLength={12}
              key={units}
              defaultValue={units === 'Métrico' ? 'm³' : 'ft³'}
            />
          </label>
        </div>
        <label>
          Precio unitario
          <input name="price" type="number" min=".01" max="100000000" step=".01" required />
        </label>
        <button data-primary="">Agregar concepto</button>
      </form>
    </article>
  );
}
type Rights = ReturnType<typeof useTeam>;
function Item({
  row,
  team,
  book,
  progress,
}: {
  row: Line;
  team: Rights;
  book: Book;
  progress?: number;
}) {
  const { money, data } = book;
  const totals = summary(row);
  function replace(entries: Estimate[]) {
    return book.write({
      ...data,
      lines: data.lines.map((r) => (r.id === row.id ? { ...row, entries } : r)),
    });
  }
  const remaining =
    row.quantity -
    row.entries.filter((e) => e.state !== 'Devuelta').reduce((s, e) => s + e.units, 0);
  function decide(entry: Estimate, state: string) {
    replace(
      row.entries.map((e) =>
        e.id === entry.id ? { ...e, state, by: team.current?.email || 'Administración' } : e,
      ),
    );
  }
  return (
    <article>
      <h2>{row.name}</h2>
      {row.activity ? (
        <p>
          {JSON.parse(row.activity)[1]} · Campo:{' '}
          {progress === undefined ? 'sin registro' : progress + '%'}
        </p>
      ) : null}
      <p>
        {totals.units} / {row.quantity} {row.unit} · {money(row.price)} por unidad
      </p>
      <strong>
        {money(totals.earned)} de {money(totals.budget)}
      </strong>
      {team.canEdit && remaining > 0.0001 ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const estimate = {
              id: uuid(),
              units: Number(f.get('units')),
              cost: Number(f.get('cost')),
              at: stamp(),
              note: text(f, 'note'),
              state: 'Pendiente',
            };
            if (replace([estimate, ...row.entries])) e.currentTarget.reset();
          }}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <label>
              Cantidad ejecutada
              <input
                name="units"
                type="number"
                step=".001"
                min=".001"
                max={remaining.toFixed(3)}
                required
              />
            </label>
            <label>
              Costo real
              <input name="cost" type="number" step=".01" min="0" max="100000000000" required />
            </label>
          </div>
          <label>
            Referencia
            <input name="note" maxLength={160} />
          </label>
          <button>Enviar a revisión</button>
        </form>
      ) : null}
      {row.entries.map((e) => (
        <section key={e.id} className="space-y-2 border-t border-line py-3">
          <p>
            {date(e.at)} · {e.note}
          </p>
          <strong>
            {e.units} {row.unit} · {money(e.cost)}
          </strong>
          <p>
            {e.state} · {e.by}
          </p>
          {e.state === 'Pendiente' && team.canApprove ? (
            <div className="flex flex-wrap gap-2">
              <button data-primary="" onClick={() => decide(e, 'Aprobada')}>
                Aprobar estimación
              </button>
              <button onClick={() => decide(e, 'Devuelta')}>Devolver</button>
            </div>
          ) : null}
        </section>
      ))}
    </article>
  );
}
export function Finance({ work: source }: { work: Workspace }) {
  const work = useLocalPlan(source);
  const book = useFinance(work.id);
  const team = useTeam(work.id);
  const records = useEntries(work.id);
  const [filter, search] = useState('');
  const rows = book.data.lines.filter((r) => r.name.toLowerCase().includes(filter.toLowerCase()));
  return (
    <div className="space-y-5">
      <Header book={book} />
      <p role="status">{book.feedback}</p>
      <div className="grid gap-4 lg:grid-cols-[2fr_3fr]">
        {team.canApprove ? (
          <Catalog book={book} work={work} />
        ) : (
          <p>El catálogo se edita con permisos de supervisión.</p>
        )}
        <div className="space-y-4">
          <input
            type="search"
            value={filter}
            onChange={(e) => search(e.target.value)}
            aria-label="Buscar conceptos"
            placeholder="Buscar conceptos"
          />
          {!rows.length ? <p>No hay conceptos para mostrar.</p> : null}
          {rows.map((row) => (
            <Item
              key={row.id}
              row={row}
              team={team}
              book={book}
              progress={
                records.find((r) => r.progress !== undefined && r.activity === row.activity)
                  ?.progress
              }
            />
          ))}
        </div>
      </div>
    </div>
  );
}
