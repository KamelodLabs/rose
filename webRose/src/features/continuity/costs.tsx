import { usePage, useViewValue } from './window';
import { PricePicker, type SourcePrice } from './price-picker';
import { Commitments } from './commitments';
import { displayDate, unitLabel } from '@/shared/continuity/display';
import { useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Button } from '@/shared/ui/button';
import {
  supported,
  available,
  decide,
  type Rate,
  type Claim,
} from '@/shared/continuity/coordination';
import { input, line, money, type Access } from './coordination';
import { fieldRows } from '@/shared/continuity/ledger';
function revisedRate(rate: Rate, current: Rate | undefined, reason: string) {
  const amount = rate.quantity * rate.price;
  const initial = current ? current.quantity * current.price : amount;
  const entry = {
    amount: amount - initial,
    kind: 'Cambio' as const,
    date: new Date().toISOString(),
    reason,
  };
  return {
    ...rate,
    original: current?.original ?? initial,
    entries: current || reason ? [entry, ...(current?.entries ?? [])] : [],
  };
}
function RateFields({
  source,
  current,
  unit,
}: {
  source?: SourcePrice;
  current?: Rate;
  unit: string;
}) {
  return (
    <>
      {' '}
      <label className="grid gap-1 text-sm">
        Unidad
        <input
          className={input + ' w-20'}
          required
          pattern=".*\S.*"
          list="units"
          name="unit"

          readOnly={!!source}
          defaultValue={source?.unit ?? unitLabel(current?.unit ?? unit)}
        />
      </label>
      <datalist id="units">
        {['m²', 'm³', 'kg', 'm', 'pza'].map((u) => (
          <option key={u}>{u}</option>
        ))}
      </datalist>
      <label className="grid gap-1 text-sm">
        Precio unitario
        <input
          className={input + ' w-32'}
          required
          name="price"
          type="number"
          min="0.01"
          step="0.01"

          readOnly={!!source}
          defaultValue={source?.price ?? current?.price}
        />
      </label>
    </>
  );
}
function description(reason: string, source?: SourcePrice) {
  return [reason, source && 'Precio de ' + source.source].filter(Boolean).join(' · ');
}
function budgetUnit(current: Rate | undefined, unit: string) {
  return current?.unit ?? unit;
}
function Budget({ project, update, taskId, unit }: Access & { taskId: string; unit: string }) {
  const current = project.rates?.find((r) => r.taskId === taskId);
  const [source, pick] = useState<SourcePrice>();
  const booked = project.claims?.some((c) => c.taskId === taskId && c.status !== 'Devuelta');
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const rate = {
      taskId,
      quantity: Number(data.get('quantity')),
      price: Number(data.get('price')),
      unit: String(data.get('unit')).trim(),
    };
    if (
      !rate.unit ||
      !Number.isFinite(rate.quantity * rate.price) ||
      rate.quantity <= 0 ||
      rate.price <= 0 ||
      booked
    )
      return;
    const reason = String(data.get('reason') ?? '').trim();
    if (current && !reason) return;
    const next = revisedRate(rate, current, description(reason, source));
    pick(undefined);
    update({
      ...project,
      rates: [next, ...(project.rates ?? []).filter((r) => r.taskId !== taskId)],
    });
  }
  return (
    <form onSubmit={save} className={line}>
      {booked ? (
        <p className="text-sm text-muted">
          Partida fijada por una estimación en revisión o aprobada.
        </p>
      ) : (
        <div className="flex flex-wrap items-end gap-2" key={taskId + JSON.stringify(current)}>
          <PricePicker
            documents={project.documents}
            unit={budgetUnit(current, unit)}
            onPick={pick}
          />
          {source && (
            <div className="w-full text-sm">
              Precio de {source.source} · {money(source.price)} por {source.unit}{' '}
              <button type="button" className="underline" onClick={() => pick(undefined)}>
                Quitar precio
              </button>
            </div>
          )}
          <label className="grid gap-1 text-sm">
            Cantidad
            <input
              className={input + ' w-28'}
              required
              name="quantity"
              type="number"
              min="0.000001"
              step="0.000001"
              defaultValue={current?.quantity}
            />
          </label>
          <RateFields key={source?.source} source={source} current={current} unit={unit} />
          {current && (
            <input
              required
              name="reason"
              placeholder="Justificación del cambio"
              aria-label="Justificación del cambio"
              className={input}
            />
          )}
          <Button type="submit">{current ? 'Actualizar' : 'Presupuestar'}</Button>
        </div>
      )}
    </form>
  );
}
function Part({ rate, project, update, member }: Access & { rate: Rate }) {
  const left = available(project, rate);
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const quantity = Number(new FormData(e.currentTarget).get('quantity'));
    if (!(quantity > 0 && quantity <= left)) return;
    const claim: Claim = {
      ...rate,
      id: crypto.randomUUID(),
      date: new Date().toISOString(),
      quantity,
      status: 'En revisión',
    };
    update({ ...project, claims: [claim, ...(project.claims ?? [])] });
  }
  return (
    <div className={line}>
      <div className="grow">
        <h3 className="font-semibold">
          {project.tasks.find((t) => t.id === rate.taskId)?.title} ·{' '}
          {money(rate.quantity * rate.price)}
        </h3>
        <p className="text-sm text-muted">
          {rate.quantity} {unitLabel(rate.unit)} × {money(rate.price)} · Disponible: {left}{' '}
          {unitLabel(rate.unit)}
        </p>
      </div>
      {!member && left > 0 ? (
        <form onSubmit={submit} className="flex flex-wrap gap-2">
          <input
            className={input + ' w-28'}
            key={left}
            aria-label="Cantidad a estimar"
            required
            type="number"
            step="0.000001"
            min="0.000001"
            max={left}
            name="quantity"
            defaultValue={left}
          />
          <Button type="submit">Enviar a revisión</Button>
        </form>
      ) : (
        <Link className="text-sm underline" href="/resumen?vista=control">
          Ver avances
        </Link>
      )}
    </div>
  );
}
export function Estimate({ claim, project, update, member }: Access & { claim: Claim }) {
  const [note, set] = useState('');
  function review(status: 'Devuelta' | 'Aprobada') {
    update(
      decide(project, claim.id, status, {
        author: member?.name ?? 'Supervisión web',
        note: note.trim(),
      }),
    );
  }
  return (
    <article tabIndex={-1} id={claim.id} className={line}>
      <div className="grow">
        <h3 className="font-semibold">
          {project.tasks.find((t) => t.id === claim.taskId)?.title} ·{' '}
          {money(claim.quantity * claim.price)}
        </h3>
        <p className="text-sm text-muted">
          {claim.status} · {claim.quantity} {unitLabel(claim.unit)} · {displayDate(claim.date)}
        </p>
        {claim.decision && (
          <p>
            {claim.decision.author} · {displayDate(claim.decision.date)} · {claim.decision.note}
          </p>
        )}
      </div>
      {claim.status === 'En revisión' && (!member || member.role === 'reviewer') && (
        <>
          <input
            className={input}
            aria-label="Motivo de devolución"
            placeholder="Motivo de devolución"
            value={note}
            onChange={(e) => set(e.target.value)}
          />
          <Button variant="secondary" disabled={!note.trim()} onClick={() => review('Devuelta')}>
            Devolver
          </Button>
          {supported(project, claim) ? (
            <Button onClick={() => review('Aprobada')}>Aprobar</Button>
          ) : (
            <p>Falta avance aprobado para cubrir la estimación.</p>
          )}
        </>
      )}
    </article>
  );
}

function Ledger(props: Access) {
  const { project } = props;
  const [search, find] = useViewValue(project.id, 'cost-query', '');
  const [selected, select] = useViewValue<string | null | undefined>(
    project.id,
    'partida',
    undefined,
  );
  const all = useMemo(() => fieldRows(project), [project]);
  const rows = all.filter((row) => row.title.toLowerCase().includes(search.trim().toLowerCase()));
  const page = usePage(
    rows,
    'Páginas de partidas',
    search,
    (r) => 'partida-' + encodeURIComponent(r.id),
  );
  const active =
    selected === undefined
      ? page.anchor
        ? rows.find((r) => 'partida-' + encodeURIComponent(r.id) === page.anchor)?.id
        : project.rates?.[0]?.taskId
      : selected;
  return (
    <section className="cost-book">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
        <h2>Partidas · {rows.length}</h2>
        <input
          type="search"
          className={input}
          aria-label="Buscar partida"
          placeholder="Buscar partida…"
          value={search}
          onChange={(e) => find(e.target.value)}
        />
      </div>
      {page.controls}
      <div className="cost-row cost-head" aria-hidden="true">
        <span>Actividad</span>
        <span>Campo aprobado</span>
        <span>Por validar</span>
        <span>Presupuesto</span>
        <span>Por estimar</span>
      </div>
      {!rows.length && <p className="py-4">Sin partidas para esta búsqueda.</p>}
      {page.items.map(({ id, title, approved, pending, rate, unit }) => {
        const anchor = 'partida-' + encodeURIComponent(id);
        const open = active === id;
        return (
          <div key={id}>
            <button
              type="button"
              className="cost-row"
              id={anchor}
              aria-expanded={open}
              onClick={() => select(open ? null : id)}
            >
              <strong>
                <span aria-hidden="true">{open ? '−' : '+'} </span>
                {title}
              </strong>
              <span data-label="Campo aprobado">{approved}</span>
              <span data-label="Por validar">{pending}</span>
              <span data-label="Presupuesto">
                {rate ? money(rate.price * rate.quantity) : 'Sin precio'}
              </span>
              <span data-label="Por estimar">
                {rate ? money(available(project, rate) * rate.price) : '—'}
              </span>
            </button>
            {open && (
              <div className="cost-detail">
                {rate && (
                  <>
                    <Part {...props} rate={rate} />
                    <Commitments {...props} rate={rate} />
                  </>
                )}
                {!props.member &&
                  (rate ? (
                    <details className="action-sheet">
                      <summary>Editar presupuesto</summary>
                      <Budget {...props} taskId={id} unit={unit} />
                    </details>
                  ) : (
                    <Budget {...props} taskId={id} unit={unit} />
                  ))}
                {!rate && props.member && <p>La partida aún no tiene presupuesto.</p>}
              </div>
            )}
          </div>
        );
      })}
    </section>
  );
}
export function Costs(props: Access) {
  const { rates = [], claims = [], tasks } = props.project;
  const page = usePage(claims, 'Páginas de estimaciones', '', (claim) => claim.id);
  const total = (list: Rate[]) => money(list.reduce((s, r) => s + r.quantity * r.price, 0));
  return (
    <>
      {rates.length > 0 ? (
        <div className="work-totals">
          {[
            ['Presupuesto · MXN', total(rates)],
            ['Estimaciones en revisión', total(claims.filter((c) => c.status === 'En revisión'))],
            ['Estimaciones aprobadas', total(claims.filter((c) => c.status === 'Aprobada'))],
          ].map(([key, value]) => (
            <div key={key}>
              <p className="text-sm text-muted">{key}</p>
              <strong className="text-xl tabular-nums">{value}</strong>
            </div>
          ))}
        </div>
      ) : null}
      <p className="text-sm text-muted">
        {rates.length} de {tasks.length} partidas con precio.{' '}
        {rates.length
          ? 'Solo se puede estimar el avance aprobado en la misma unidad. Las cantidades en revisión quedan reservadas.'
          : !props.member
            ? 'Abre una actividad para definir cantidad y precio unitario en MXN.'
            : ''}
      </p>
      <Ledger key={props.project.id} {...props} />
      {claims.length > 0 && <h2 className="font-semibold">Estimaciones · {claims.length}</h2>}
      {page.controls}
      {page.items.map((c) => (
        <Estimate {...props} key={c.id} claim={c} />
      ))}
    </>
  );
}
