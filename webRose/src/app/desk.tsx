'use client';
import { countLabel } from '@/shared/lib/record-labels';
import { useSyncExternalStore } from 'react';
import { answer } from './answer';
import { AgentChat, DospNotch } from '@/features/assistant';
import { brief, snapshot, parseEntries, type Workspace } from './journal';

function subscribe(refresh: () => void) {
  window.addEventListener('storage', refresh);
  window.addEventListener('journal', refresh);
  return () => {
    window.removeEventListener('storage', refresh);
    window.removeEventListener('journal', refresh);
  };
}
export function useEntries(id: string) {
  const raw = useSyncExternalStore(
    subscribe,
    () => snapshot(id),
    () => null,
  );
  try {
    return parseEntries(raw);
  } catch {
    return [];
  }
}
function issueCount(work: Workspace) {
  return work.issues.filter((issue) => issue.status !== 'closed').length;
}
export function Desk({ work, panel = false }: { work: Workspace | null; panel?: boolean }) {
  const id = work?.id;
  const entries = useEntries(id ?? '');
  const replies = brief(work, entries).map((reply) => ({
    ...reply,
    resolve: (text: string) => (work ? answer(text, work, entries) : undefined),
  }));
  if (panel) return <DospNotch key={id} replies={replies} />;
  return (
    <AgentChat
      key={id}
      greeting={work?.name ?? 'Soy Dosp.'}
      intro={
        work
          ? `${countLabel(work.activities.length, 'actividad vigente', 'actividades vigentes')} · **${countLabel(issueCount(work), 'incidencia pendiente', 'incidencias pendientes')}**.`
          : 'Organiza tu primera obra y registra lo que ocurre en campo.'
      }
      introLink={
        work
          ? { href: '/resumen', label: 'Ver resumen' }
          : { href: '/programa', label: 'Crear obra' }
      }
      replies={replies}
    />
  );
}
