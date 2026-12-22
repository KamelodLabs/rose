import { createGoal, localMinute, type Goal } from './goals';
import { readEntries, type Workspace } from './journal';
import { loadThread, saveThread, type Thread } from './thread';

export function update(id: string, change: (thread: Thread) => Thread) {
  const current = loadThread(id);
  saveThread(id, change(current));
}

export function patch(id: string, goalId: string, change: Partial<Goal>) {
  update(id, (thread) => ({
    ...thread,
    goals: thread.goals.map((g) => (g.id === goalId ? { ...g, ...change } : g)),
  }));
}

export function validProgress(value?: number) {
  return value !== undefined && Number.isFinite(value) && value >= 0 && value <= 100;
}
export function transition(id: string, goalId: string, stage: Goal['stage']) {
  update(id, (thread) => {
    const goals = thread.goals.map((g) => {
      if (g.id !== goalId || g.stage === stage) return g;
      if (stage === 'approved' && !g.body.trim())
        throw Error('Escribe el contenido antes de confirmar.');
      if (stage === 'approved' && g.kind === 'field' && !validProgress(g.progress))
        throw Error('Falta el avance.');
      return {
        ...g,
        stage,
        closed: false,
        confirmedAt: stage === 'approved' ? new Date().toISOString() : undefined,
      };
    });
    const memory = goals.findLast((g) => g.kind === 'memory' && g.stage === 'approved')?.body ?? '';
    return { ...thread, goals, memory };
  });
}

function nextWeek(due: string, now: Date) {
  const next = new Date(due);
  if (!Number.isFinite(next.getTime())) throw Error('Fecha de recordatorio no válida');
  do {
    next.setDate(next.getDate() + 7);
  } while (next <= now);
  return localMinute(next);
}

export function runDue(work: Workspace, now = new Date()) {
  const thread = loadThread(work.id);
  const ready = thread.goals.filter(
    (g) => g.kind === 'reminder' && g.stage === 'approved' && g.due <= localMinute(now),
  );
  if (!ready.length) return;
  const entries = readEntries(work.id);
  const drafts: Goal[] = [];
  const goals = thread.goals.map((g): Goal => {
    if (!ready.includes(g)) return g;
    if (/reporte|resumen|informe/i.test(g.body)) {
      const draft = createGoal('Prepara un informe semanal', { work, entries, thread }, now);
      drafts.push({ ...draft, prompt: 'Programado · ' + g.body });
    }
    return {
      ...g,
      stage: g.weekly ? 'approved' : 'done',
      delivered: now.toISOString(),
      closed: false,
      due: g.weekly ? nextWeek(g.due, now) : g.due,
    };
  });
  saveThread(work.id, { ...thread, goals: [...goals, ...drafts] });
}
