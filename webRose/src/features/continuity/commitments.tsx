import { measured } from '@/shared/continuity/display';
import type { FormEvent } from 'react';
import { Button } from '@/shared/ui/button';
import type { Rate, Movement } from '@/shared/continuity/coordination';
import { valued, percentage } from '@/shared/continuity/ledger';
import { input, line, money, type Access } from './coordination';
import Link from 'next/link';
function label(entry: Movement) {
  if (entry.kind === 'Cambio' && entry.amount === 0) return 'Referencia';
  return entry.kind + ' · ' + money(entry.amount);
}
export function Commitments({ project, update, member, rate }: Access & { rate: Rate }) {
  const v = valued(project, rate);
  function record(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const amount = Number(data.get('amount'));
    const reason = String(data.get('reason')).trim();
    if (!reason || !Number.isFinite(amount) || amount <= 0) return;
    const entry: Movement = { amount, reason, kind: 'Compromiso', date: new Date().toISOString() };
    update({
      ...project,
      rates: project.rates!.map((r) =>
        r === rate ? { ...r, entries: [entry, ...(r.entries ?? [])] } : r,
      ),
    });
    form.reset();
  }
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
        {project.reports
          .filter((r) => r.taskId === rate.taskId && measured(r))
          .map((r) => (
            <Link key={r.id} href={'/evidencia#' + r.id} className="block underline">
              {r.quantity} {r.unit} · {r.note} · {r.reviews?.[0]?.status ?? 'Pendiente'}
            </Link>
          ))}
        {rate.entries?.map((e, i) => (
          <p key={i}>
            {e.date.slice(0, 10)} · {label(e)} · {e.reason}
          </p>
        ))}
        {!member && (
          <form onSubmit={record} className={line}>
            <input
              type="number"
              name="amount"
              aria-label="Importe comprometido"
              placeholder="Importe MXN"
              min="0.01"
              step="0.01"
              className={input}
              required
            />
            <input
              name="reason"
              aria-label="Orden o contrato"
              placeholder="Orden o contrato"
              className={input}
              required
            />
            <Button size="sm" type="submit">
              Registrar compromiso
            </Button>
          </form>
        )}
      </details>
    </div>
  );
}
