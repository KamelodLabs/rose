'use client';
import { useLocalPlan } from './local-plan';
import { useState, useEffect, useEffectEvent } from 'react';
import type { Workspace, RecordEntry } from '../journal';
import { Crew, PersonPicker } from '@/shared/ui/person-picker';
import { Checklist } from './checklist';
import { crew, useTeam } from './team';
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
    <article className="station-form">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const checks = f
            .getAll('checks')
            .map(String)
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
        <Crew.Provider value={crew(team.data)}>
          <PersonPicker label="Responsable" name="owner" />
        </Crew.Provider>
        <label>
          Fecha límite
          <input type="date" name="due" />
        </label>
        <label>
          Detalle
          <textarea name="body" required={kind === 'Solicitud de información'} />
        </label>
        {kind === 'Inspección' && <Checklist />}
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
    <article>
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
      <details>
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
function useTicketNavigation(
  data: Case[],
  select: (id: string) => void,
  choose: (filter: string) => void,
) {
  const ready = data.length > 0;
  const exists = useEffectEvent((id: string) => data.some((item) => item.id === id));
  useEffect(() => {
    if (!ready) return;
    let frame: number;
    function reveal() {
      const id = window.location.hash.slice(1);
      if (!id || !exists(id)) return;
      choose('Todos');
      select(id);
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const target = document.getElementById(id);
        target?.querySelector('summary')?.focus({ preventScroll: true });
        target?.scrollIntoView?.({ block: 'start' });
      });
    }
    reveal();
    window.addEventListener('hashchange', reveal);
    window.addEventListener('popstate', reveal);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('hashchange', reveal);
      window.removeEventListener('popstate', reveal);
    };
  }, [ready, select, choose]);
}
export function Control({ work: source }: { work: Workspace }) {
  const work = useLocalPlan(source);
  const team = useTeam(work.id);
  const { data, feedback, write } = useCases(work.id);
  const [filter, choose] = useState('Todos');
  const [creating, open] = useState(false);
  const [selected, select] = useState('');
  useTicketNavigation(data, select, choose);
  const email = team.current?.email;
  const shown = data.filter((r) => {
    if (filter === 'Pendientes') return !r.closed;
    if (filter === 'Mis menciones') return r.history.some((h) => h.body.includes('@' + email));
    if (filter === 'Mis asignaciones') return r.owner === email;
    return true;
  });
  return (
    <div className="space-y-4">
      <div className="station-tools">
        <h2>Seguimientos · {shown.length}</h2>
        <div className="flex gap-2 flex-wrap">
          <label>
            <span className="sr-only">Filtrar seguimientos</span>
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
          {team.canEdit ? (
            <button data-primary="" aria-expanded={creating} onClick={() => open(!creating)}>
              {creating ? 'Cancelar' : 'Nuevo seguimiento'}
            </button>
          ) : (
            <p>Modo de consulta</p>
          )}
        </div>
      </div>
      {creating && team.canEdit && (
        <OpenCase
          work={work}
          team={team}
          add={(row) => {
            const ok = write([row, ...data]);
            if (ok) {
              choose('Todos');
              select(row.id);
              open(false);
            }
            return ok;
          }}
        />
      )}
      <p role="status">{feedback}</p>
      <div>
        {!shown.length && (
          <p>Aquí aparecerán las inspecciones, acuerdos y solicitudes de información.</p>
        )}
        {shown.map((row) => (
          <details
            className="station-panel border-t border-line scroll-mt-16"
            key={row.id}
            id={row.id}
            open={selected === row.id}
            onToggle={(e) => {
              if (e.currentTarget.open) select(row.id);
              else select((prev) => (prev === row.id ? '' : prev));
            }}
          >
            <summary>
              <div className="grow">
                <span className="block text-xs text-muted">
                  {row.kind} · {row.owner || 'Sin asignar'}
                </span>
                {row.subject}
              </div>
              <small>{row.closed ? 'Aprobado' : 'Pendiente'}</small>
            </summary>
            <Ticket
              row={row}
              team={team}
              save={(next) => write(data.map((r) => (r.id === next.id ? next : r)))}
            />
          </details>
        ))}
      </div>
    </div>
  );
}
