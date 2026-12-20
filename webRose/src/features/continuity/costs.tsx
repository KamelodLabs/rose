import { Commitments } from './commitments';
import { displayDate, unitLabel } from '@/shared/continuity/display';
import { useState, type FormEvent } from 'react';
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
function suggestedUnit(project: Access['project'], taskId: string) {
  return (
    project.reports.find((r) => r.taskId === taskId && (!r.mode || r.mode === 'Avance'))?.unit ?? ''
  );
}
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
    entries: current ? [entry, ...(current.entries ?? [])] : [],
  };
}
function Budget({ project, update }: Access) {
  const [taskId, pick] = useState(project.tasks[0]!.id);
  const current = project.rates?.find((r) => r.taskId === taskId);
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
    const next = revisedRate(rate, current, reason);
    update({
      ...project,
      rates: [next, ...(project.rates ?? []).filter((r) => r.taskId !== taskId)],
    });
  }
  return (
    <form onSubmit={save} className={line}>
      <label className="grid gap-1 text-sm">
        Partida
        <select className={input} value={taskId} onChange={(e) => pick(e.target.value)}>
          {project.tasks.map((t) => (
            <option value={t.id} key={t.id}>
              {t.title}
            </option>
          ))}
        </select>
      </label>
      {booked ? (
        <p className="text-sm text-muted">
          Partida fijada por una estimación en revisión o aprobada.
        </p>
      ) : (
        <div className="flex flex-wrap items-end gap-2" key={taskId + JSON.stringify(current)}>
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
          <label className="grid gap-1 text-sm">
            Unidad
            <input
              className={input + ' w-20'}
              required
              pattern=".*\S.*"
              list="units"
              name="unit"
              defaultValue={unitLabel(current?.unit ?? suggestedUnit(project, taskId))}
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
              defaultValue={current?.price}
            />
          </label>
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
export function Costs(props: Access) {
  const { rates = [], claims = [] } = props.project;
  const total = (list: Rate[]) =>
    !list.length ? 'Sin datos' : money(list.reduce((s, r) => s + r.quantity * r.price, 0));
  return (
    <>
      <div className="work-totals">
        {[
          ['Presupuesto · MXN', total(rates)],
          ['En revisión', total(claims.filter((c) => c.status === 'En revisión'))],
          ['Aprobado', total(claims.filter((c) => c.status === 'Aprobada'))],
        ].map(([key, value]) => (
          <div key={key}>
            <p className="text-sm text-muted">{key}</p>
            <strong className="text-xl tabular-nums">{value}</strong>
          </div>
        ))}
      </div>
      {!props.member && (
        <details className="action-sheet">
          <summary>{rates.length ? 'Editar presupuesto' : 'Crear presupuesto'}</summary>
          <Budget {...props} />
        </details>
      )}
      <p className="text-sm text-muted">
        Solo puedes estimar avances aprobados en la misma unidad. Las cantidades enviadas se
        reservan hasta su devolución.
      </p>
      {rates.map((r) => (
        <section key={r.taskId}>
          <Part {...props} rate={r} />
          <Commitments {...props} rate={r} />
        </section>
      ))}
      <h2 className="font-semibold">Estimaciones · {claims.length}</h2>
      {!claims.length && (
        <p className="text-sm text-muted">Todavía no hay estimaciones enviadas.</p>
      )}
      {claims.map((c) => (
        <Estimate {...props} key={c.id} claim={c} />
      ))}
    </>
  );
}
