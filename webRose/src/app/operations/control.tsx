'use client';
import { useLocalPlan } from './local-plan';
import { useState } from 'react';
import type { Workspace, RecordEntry } from '../journal';
import { useTeam } from './team';
import { date, stamp, text, useShelf, uuid } from './shelf';

type Case = {
  id: string;
  subject: string;
  kind: string;
  owner: string;
  due: string;
  activity: string;
  checks: string[];
  done: number[];
  closed: boolean;
  history: { at: string; actor: string; body: string }[];
};
type Team = ReturnType<typeof useTeam>;
function event(team: Team, body: string) {
  return { at: stamp(), actor: team.current?.email || 'Administración', body };
}
function useCases(id: string) {
  return useShelf<Case[]>('control/' + id, []);
}
export function usePending(id: string): RecordEntry[] {
  return useCases(id)
    .data.filter((row) => !row.closed)
    .map((row) => ({
      id: row.id,
      type: 'alerta',
      control: true,
      title: row.subject,
      at: row.history[0]!.at,
      level: row.kind,
      body: [row.owner, row.due, row.history[0]!.body].filter(Boolean).join(' · '),
    }));
}
function OpenCase({
  work,
  team,
  add,
}: {
  work: Workspace;
  team: Team;
  add: (row: Case) => boolean;
}) {
  const [kind, set] = useState('Inspección');
  const [error, warn] = useState('');
  return (
    <article>
      <h2>Nuevo seguimiento</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const checks = text(f, 'checks')
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean);
          const subject = text(f, 'subject');
          if (!subject || (!checks.length && kind === 'Inspección'))
            return warn('Escribe el asunto y los puntos de revisión.');
          const row = {
            id: uuid(),
            subject,
            kind,
            checks,
            owner: text(f, 'owner'),
            activity: text(f, 'activity'),
            due: text(f, 'due'),
            done: [],
            closed: false,
            history: [event(team, text(f, 'body') || 'Apertura')],
          };
          if (add(row)) {
            e.currentTarget.reset();
            set('Inspección');
            warn('');
          }
        }}
      >
        <label>
          Tipo
          <select value={kind} onChange={(e) => set(e.target.value)}>
            <option>Inspección</option>
            <option>Solicitud de información</option>
            <option>Acuerdo</option>
            <option>Bloqueo</option>
          </select>
        </label>
        <label>
          Asunto
          <input name="subject" required maxLength={160} />
        </label>
        <label>
          Actividad
          <select name="activity">
            <option value="">General</option>
            {work.activities.map((a, i) => (
              <option key={i}>
                {a.name} · {a.program}
              </option>
            ))}
          </select>
        </label>
        <label>
          Responsable
          <input name="owner" list="crew" maxLength={100} />
        </label>
        <datalist id="crew">
          {team.data.members
            .filter((m) => m.active)
            .map((m) => (
              <option key={m.email}>{m.email}</option>
            ))}
        </datalist>
        <label>
          Fecha límite
          <input type="date" name="due" />
        </label>
        <label>
          Detalle
          <textarea name="body" required={kind === 'Solicitud de información'} />
        </label>
        {kind === 'Inspección' && (
          <label>
            Puntos de revisión
            <textarea name="checks" placeholder="Un punto por línea" required />
          </label>
        )}
        {error && <p role="alert">{error}</p>}
        <button data-primary="">Abrir seguimiento</button>
      </form>
    </article>
  );
}
function Ticket({ row, team, save }: { row: Case; team: Team; save: (row: Case) => boolean }) {
  function log(body: string, patch: Partial<Case> = {}) {
    return save({ ...row, ...patch, history: [event(team, body), ...row.history] });
  }
  const [draft, setDraft] = useState('');
  function decide() {
    const note = draft.trim();
    const label = row.closed ? 'Reabierto' : 'Aprobado';
    if (log(note ? label + ' · ' + note : label, { closed: !row.closed })) setDraft('');
  }
  const ready = row.checks.length === row.done.length;
  return (
    <article id={row.id} className="scroll-mt-16">
      <p>
        {row.kind} · {row.closed ? 'Aprobado' : 'Pendiente'} · {row.due || 'Sin fecha'}
      </p>
      <h2>{row.subject}</h2>
      <p>
        {row.activity || 'General'} · {row.owner || 'Sin asignar'}
      </p>
      {row.checks.map((item, i) => (
        <label key={i} className="block">
          <input
            type="checkbox"
            checked={row.done.includes(i)}
            disabled={!team.canEdit || row.closed}
            onChange={(e) => {
              const checked = e.target.checked;
              log((checked ? 'Verificado: ' : 'Pendiente: ') + item, {
                done: checked ? [...row.done, i] : row.done.filter((n) => n !== i),
              });
            }}
          />
          {item}
        </label>
      ))}
      {!row.closed && team.canEdit && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const value = text(new FormData(e.currentTarget), 'body');
            if (value && log(value)) setDraft('');
          }}
        >
          <label>
            Respuesta o comentario
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              required
              name="body"
              placeholder="Menciona con @correo"
            />
          </label>
          <button>Comentar</button>
        </form>
      )}
      {team.canApprove && (
        <button disabled={!ready} data-primary="" onClick={decide}>
          {row.closed ? 'Reabrir' : 'Aprobar'}
        </button>
      )}
      <details open>
        <summary>Historial · {row.history.length}</summary>
        {row.history.map((h, i) => (
          <section key={i} className="border-t border-line py-2">
            <time className="text-xs text-muted">{date(h.at)}</time>
            <p>
              {h.actor} · {h.body}
            </p>
          </section>
        ))}
      </details>
    </article>
  );
}
export function Control({ work: source }: { work: Workspace }) {
  const work = useLocalPlan(source);
  const team = useTeam(work.id);
  const { data, feedback, write } = useCases(work.id);
  const [filter, choose] = useState('Todos');
  const email = team.current?.email;
  const shown = data.filter((r) => {
    if (filter === 'Pendientes') return !r.closed;
    if (filter === 'Mis menciones') return r.history.some((h) => h.body.includes('@' + email));
    if (filter === 'Mis asignaciones') return r.owner === email;
    return true;
  });
  return (
    <div className="grid gap-5 lg:grid-cols-[2fr_3fr]">
      {team.canEdit ? (
        <OpenCase work={work} team={team} add={(row) => write([row, ...data])} />
      ) : (
        <p>Modo de consulta</p>
      )}
      <div className="space-y-4">
        <label>
          Seguimientos · {shown.length}
          <select value={filter} onChange={(e) => choose(e.target.value)}>
            <option>Todos</option>
            <option>Pendientes</option>
            {email && (
              <>
                <option>Mis menciones</option>
                <option>Mis asignaciones</option>
              </>
            )}
          </select>
        </label>
        <p role="status">{feedback}</p>
        {!shown.length && (
          <p>Aquí aparecerán las inspecciones, acuerdos y solicitudes de información.</p>
        )}
        {shown.map((row) => (
          <Ticket
            key={row.id}
            row={row}
            team={team}
            save={(next) => write(data.map((r) => (r.id === next.id ? next : r)))}
          />
        ))}
      </div>
    </div>
  );
}
