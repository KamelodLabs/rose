import type { Coordination, Thread } from './coordination';
function stage(t: Thread) {
  return t.events.filter((e) => e.action !== 'Comentar').at(-1)?.action ?? 'Abrir';
}
const final = [
  'Resolver',
  'Conforme',
  'Aceptar cambio',
  'Rechazar cambio',
  'Verificar cumplimiento',
  'Cerrar',
  'Aceptar',
  'Aprobar solicitud',
  'Rechazar solicitud',
];

export function decisions(p: Coordination, query: string, taskId?: string) {
  if (!/decisi|acuerdo|conversaci|menci[oó]n|propo[nr]|prop[oó]n|tareas? pendientes/i.test(query))
    return;
  const propose = /prop[oó]n|propon|tareas? pendientes/i.test(query);
  const pending = propose || /pendient/i.test(query);
  const list = (p.threads ?? []).filter(
    (t) => (!taskId || t.taskId === taskId) && (!pending || !final.includes(stage(t))),
  );
  if (!list.length) return 'Sin conversaciones para este alcance.';
  return list
    .map((t) => {
      const last = t.events.at(-1)!;
      const title = t.events[0]!.note;
      const summary = [title, last.note !== title ? last.note : ''].filter(Boolean).join(' → ');
      return [
        propose ? 'Tarea propuesta: ' + title : t.kind + ': ' + summary,
        t.owner,
        t.due || 'Sin fecha',
        stage(t),
        last.author,
      ].join(' · ');
    })
    .join('\n');
}
