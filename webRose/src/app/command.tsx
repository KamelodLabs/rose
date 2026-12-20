import { useState, useSyncExternalStore, useRef, useEffect } from 'react';
import { Icon } from '@/shared/ui/icon';
import type { Thread } from './thread';

const tools = [
  ['upload', 'Importar del móvil', 'Importar paquete móvil'],
  ['site', 'Registrar avance', 'Anota en bitácora: '],
  ['report', 'Preparar informe', 'Prepara un informe de la semana con incidencias abiertas'],
  ['calendar', 'Programar resumen', 'Cada viernes a las 17 prepara un resumen ejecutivo'],
  ['workflow', 'Proponer tareas', 'Prepara las tareas de la semana'],
  ['gantt', 'Mostrar calendario', 'Muestra el Gantt de obra'],
  ['layers', 'Comparar versiones', 'Compara con la revisión anterior'],
  ['bell', 'Crear alerta', 'Crea una alerta de revisión de obra'],
  ['clock', 'Recordatorio', 'Recuérdame revisar el avance mañana a las 7'],
  ['folder', 'Paquete para Drive', 'Prepara un paquete local para Drive'],
] as const;

export const shortcuts = [
  {
    icon: 'viewfinder',
    label: 'Detectar riesgos',
    prompt: '¿Qué riesgos pueden retrasar la entrega?',
  },
  { icon: 'report', label: 'Preparar informe', prompt: 'Prepara un informe semanal' },
  { icon: 'calendar', label: 'Plan de hoy', prompt: '¿Qué actividades están en curso?' },
  { icon: 'clock', label: 'Recordatorio', prompt: 'Recuérdame revisar el avance mañana a las 7' },
] as const;

type Commands = {
  thread: Thread;
  send: (text: string) => void;
  setBrief?: (brief: boolean) => void;
};
function History({ thread, close }: { thread: Thread; close: () => void }) {
  const [review, setReview] = useState(false);
  const [query, search] = useState('');
  const term = query.trim().toLocaleLowerCase();
  const list = thread.goals
    .filter(
      (g) =>
        (!review || g.stage === 'review') &&
        [g.prompt, g.body].some((text) => text.toLocaleLowerCase().includes(term)),
    )
    .reverse();
  const state = {
    review: 'Por revisar',
    cancelled: 'Cancelado',
    approved: 'Guardado',
    done: 'Resultado',
  };
  return (
    <>
      <input
        aria-label="Buscar en el historial"
        placeholder="Buscar pregunta o respuesta"
        type="search"
        className="studio-input"
        value={query}
        onChange={(e) => search(e.target.value)}
      />
      <label className="flex items-center gap-2 py-2">
        <input type="checkbox" checked={review} onChange={(e) => setReview(e.target.checked)} />
        Solo por revisar
      </label>
      {list.length ? (
        <ol className="studio-list">
          {list.map((g) => (
            <li key={g.id}>
              <a
                className="flex items-center justify-between gap-3 hover:text-primary"
                href={'#run-' + g.id}
                onClick={() => {
                  document.getElementById('run-' + g.id)?.focus({ preventScroll: true });
                  close();
                }}
              >
                <span className="truncate">{g.prompt}</span>
                <span className="shrink-0 text-xs text-muted">{state[g.stage]}</span>
              </a>
            </li>
          ))}
        </ol>
      ) : (
        <p className="py-2 text-muted">Sin resultados en esta obra.</p>
      )}
    </>
  );
}
function subscribeDay(refresh: () => void) {
  const timer = setInterval(refresh, 60000);
  return () => clearInterval(timer);
}
function Today() {
  const day = useSyncExternalStore(
    subscribeDay,
    () =>
      new Date().toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' }),
    () => 'Hoy',
  );
  return (
    <strong className="mr-auto capitalize first-letter:uppercase">
      <Icon name="calendar" size={17} />
      {day}
    </strong>
  );
}
export function Command({ thread, send, setBrief }: Commands) {
  const [open, show] = useState('');
  const root = useRef<HTMLElement>(null);
  const close = () => show('');
  useEffect(() => {
    if (!open) return;
    const dismiss = (event: Event) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) show('');
    };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('focusin', dismiss);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('focusin', dismiss);
    };
  }, [open]);
  const pending = thread.goals.filter((g) => g.stage === 'review').length;
  return (
    <aside
      ref={root}
      className="studio-command"
      aria-label="Dosp"
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open) {
          root.current?.querySelector<HTMLButtonElement>('[aria-expanded=true]')?.focus();
          close();
        }
      }}
    >
      <div className="flex flex-wrap items-center gap-1">
        <Today />
        <button
          aria-expanded={open === 'tools'}
          onClick={() => show(open === 'tools' ? '' : 'tools')}
        >
          <Icon name="workflow" size={17} />
          Herramientas
        </button>
        <button aria-expanded={open === 'runs'} onClick={() => show(open === 'runs' ? '' : 'runs')}>
          <Icon name="clock" size={17} />
          Historial{pending ? ' · ' + pending : ''}
        </button>
        <button
          aria-expanded={open === 'settings'}
          aria-label="Memoria de obra"
          title="Memoria de obra"
          onClick={() => show(open === 'settings' ? '' : 'settings')}
        >
          <Icon name="settings" size={17} />
        </button>
      </div>
      {open && (
        <div className="command-panel">
          {open === 'runs' ? <History thread={thread} close={close} /> : null}
          {open === 'tools' ? (
            <div className="grid gap-1 pt-2 sm:grid-cols-2">
              {tools.map(([icon, name, text]) => (
                <button
                  key={name}
                  onClick={() => {
                    send(text);
                    close();
                  }}
                >
                  <Icon name={icon} size={18} />
                  {name}
                </button>
              ))}
            </div>
          ) : null}
          {open === 'settings' ? (
            <section className="grid gap-2 py-3">
              <h2 className="font-semibold">Memoria de obra</h2>
              <p>
                {thread.memory ||
                  'Escribe «Recuerda que prefiero informes breves» y confirma para guardar una preferencia.'}
              </p>

              <label className="flex items-center gap-2 py-2">
                <input
                  type="checkbox"
                  disabled={!setBrief}
                  checked={thread.brief}
                  onChange={(e) => setBrief?.(e.target.checked)}
                />
                Limitar informes a siete líneas
              </label>
              <p className="text-muted">
                La conversación y las preferencias se guardan en este navegador para esta obra.
              </p>
            </section>
          ) : null}
        </div>
      )}
    </aside>
  );
}
