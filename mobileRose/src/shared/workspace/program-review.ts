import { useEffect } from 'react';
import { batch, program, type checkpoint } from '@rose/plan-review';
import { update, type Task, type Workspace } from './model';
import type { Entry } from './agent';
export function mobilePlan(tasks: Task[]) {
  return program(tasks.map((t) => ({ ...t, id: t.activityId ?? t.title })));
}
export function saveAudit(s: Workspace, entry: Entry, patch: ReturnType<typeof checkpoint>) {
  const p = s.projects[s.active]!;
  if (!p.history?.includes(entry)) return s;
  return update(s, { history: p.history.map((e) => (e === entry ? { ...e, ...patch } : e)) });
}
export function useAuditRunner(
  state: Workspace,
  commit: (change: (s: Workspace) => Workspace) => void,
) {
  const p = state.projects[state.active];
  const entry =
    state.actor === undefined
      ? p?.history?.find((t) => t.audit?.device === 'mobile' && t.status === 'confirmed')
      : undefined;
  useEffect(() => {
    if (!p || !entry?.audit) return;
    return batch(mobilePlan(p.tasks), entry.audit, (patch) =>
      commit((s) => saveAudit(s, entry, patch)),
    );
  }, [entry, p, commit]);
}
