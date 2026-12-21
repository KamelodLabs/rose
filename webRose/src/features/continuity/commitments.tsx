import { measured } from '@/shared/continuity/display';
import { useState, type FormEvent } from 'react';
import { Button } from '@/shared/ui/button';
import type { Rate, Movement } from '@/shared/continuity/coordination';
import { valued, percentage } from '@/shared/continuity/ledger';
import { input, line, money, type Access } from './coordination';
import Link from 'next/link';
import { usePage } from './window';
function label(entry: Movement) {
  if (entry.kind === 'Compromiso' && entry.amount < 0)
    return 'Liberación · ' + money(-entry.amount);
  if (entry.kind === 'Cambio' && entry.amount === 0) return 'Referencia';
  return entry.kind + ' · ' + money(entry.amount);
}
export function Commitments({ project, update, member, rate }: Access & { rate: Rate }) {
  const v = valued(project, rate);
  const sources = usePage(
    project.reports.filter((r) => r.taskId === rate.taskId && measured(r)),
    'Soportes de campo',
    rate.taskId,
  );
  return (
    <div className="grid gap-2 pb-4 text-sm">
      <p>
        Original {money(v.base)} · Variación {money(v.total - v.base)} · Comprometido{' '}
        {money(v.committed)} · Saldo {money(v.total - v.committed)}
      </p>
      <p>
        Avance físico {percentage(v.physical)} · Financiero {percentage(v.financial)} · Aprobado{' '}
        {v.financial === null ? 'Sin estimaciones' : money(v.booked)}
      </p>
      <details>
        <summary className="cursor-pointer">Soportes y movimientos</summary>
        {!member && (
          <CommitmentEditor key={rate.taskId} project={project} rate={rate} update={update} />
        )}
        {sources.controls}
        {sources.items.map((r) => (
          <Link key={r.id} href={'/evidencia#' + r.id} className="block underline">
            {r.quantity} {r.unit} · {r.note} · {r.reviews?.[0]?.status ?? 'Pendiente'}
          </Link>
        ))}
        {rate.entries?.map((e, i) => (
          <p key={i}>
            {e.date.slice(0, 10)} · {label(e)} · {e.reason}
          </p>
        ))}
      </details>
    </div>
  );
}

type LedgerProps = Access & { rate: Rate };
type Draft = { amount: number; reason: string; version: string };
function warning(rate: Rate, amount: number, reason: string, balance: number) {
  if (!reason) return 'Escribe la orden o contrato y el motivo del movimiento.';
  if (!Number.isSafeInteger(Math.round(amount * 100)) || !amount)
    return 'Revisa el importe en MXN.';
  if (amount < 0 && Math.round((balance + amount) * 100) < 0)
    return 'No puedes liberar más del importe comprometido.';
  if (
    rate.entries?.some(
      (e) =>
        e.kind === 'Compromiso' &&
        e.amount === amount &&
        e.reason.trim().toLowerCase() === reason.toLowerCase(),
    )
  )
    return 'Ya se registró ese importe con la misma referencia. Identifica el movimiento con un folio diferente.';
  return '';
}
function CommitmentEditor({ project, rate, update }: LedgerProps) {
  const [release, choose] = useState(false);
  const [error, warn] = useState('');
  const [draft, review] = useState<Draft>();
  const [saved, tell] = useState('');
  const v = valued(project, rate);
  const version = JSON.stringify([project.id, rate]);
  function prepare(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const amount = Number(data.get('amount')) * (release ? -1 : 1);
    const reason = String(data.get('reason')).trim();
    const message = warning(rate, amount, reason, v.committed);
    warn(message);

    if (!message) review({ amount, reason, version });
  }
  function confirm() {
    if (!draft || version !== draft.version) return;
    const entry: Movement = {
      amount: draft.amount,
      reason: draft.reason,
      kind: 'Compromiso',
      date: new Date().toISOString(),
    };
    update({
      ...project,
      rates: project.rates!.map((r) =>
        r === rate ? { ...r, entries: [entry, ...(r.entries ?? [])] } : r,
      ),
    });
    review(undefined);
    choose(false);
    tell('Movimiento registrado · ' + entry.reason + ' · ' + money(entry.amount));
  }
  return (
    <div className="grid gap-2 py-3">
      <form hidden={!!draft} key={saved || 'entry'} onSubmit={prepare}>
        <div className={line}>
          <label className="grid gap-1">
            Movimiento
            <select
              className={input}
              value={release ? 'release' : 'add'}
              onChange={(e) => {
                choose(e.target.value === 'release');
                warn('');
              }}
            >
              <option value="add">Comprometer</option>
              <option value="release">Liberar</option>
            </select>
          </label>
          <label className="grid min-w-0 gap-1">
            Importe comprometido
            <input
              name="amount"
              type="number"
              min="0.01"
              step="0.01"
              className={input}
              required
              placeholder="MXN"
            />
          </label>
          <label className="grid min-w-0 gap-1">
            Orden o contrato
            <input
              name="reason"
              className={input}
              required
              maxLength={300}
              placeholder="Folio y motivo"
            />
          </label>
          <Button type="submit" size="sm">
            Revisar movimiento
          </Button>
        </div>
        {error && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
      </form>
      {draft && (
        <div className="grid gap-2 rounded-control border border-line bg-raised p-4 tabular-nums">
          <strong>
            {draft.reason} · {money(draft.amount)} MXN
          </strong>
          <p>
            Comprometido {money(v.committed)} → {money(v.committed + draft.amount)}
          </p>
          <p>
            Saldo {money(v.total - v.committed)} → {money(v.total - v.committed - draft.amount)}
          </p>
          {v.committed + draft.amount - v.total >= 0.005 && (
            <p role="alert" className="text-danger">
              Exceso sobre presupuesto · {money(v.committed + draft.amount - v.total)}
            </p>
          )}
          {version !== draft.version && (
            <p role="alert">La partida cambió. Vuelve a revisar los importes.</p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => review(undefined)}>
              Volver a editar
            </Button>
            <Button disabled={version !== draft.version} onClick={confirm}>
              Confirmar movimiento
            </Button>
          </div>
        </div>
      )}
      {saved && !draft && <p role="status">{saved}</p>}
    </div>
  );
}
