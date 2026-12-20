'use client';
import { usePending } from './operations/control';
import { useLocalPlan } from './operations/local-plan';
import { Studio } from './studio';
import { countLabel } from '@/shared/lib/record-labels';
import { decode, listen, rawThread, empty } from './thread';
import { runDue } from './actions';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { shortcuts } from './command';
import { AgentChat, DospNotch } from '@/features/assistant';
import { withActions, brief, snapshot, parseEntries, type Workspace } from './journal';

function subscribe(refresh: () => void) {
  window.addEventListener('storage', refresh);
  window.addEventListener('journal', refresh);
  return () => {
    window.removeEventListener('storage', refresh);
    window.removeEventListener('journal', refresh);
  };
}
export function useThread(id: string) {
  const raw = useSyncExternalStore(
    listen,
    () => rawThread(id),
    () => null,
  );
  try {
    return decode(raw);
  } catch {
    return empty;
  }
}
function Clock({ work }: { work: Workspace }) {
  const [failed, fail] = useState(false);
  useEffect(() => {
    const run = () => {
      try {
        runDue(work);
        fail(false);
      } catch {
        fail(true);
      }
    };
    run();
    const timer = setInterval(run, 30000);
    window.addEventListener('focus', run);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', run);
    };
  }, [work]);
  return failed ? (
    <p role="alert">
      No se pudo actualizar la agenda local. Revisa el almacenamiento del navegador.
    </p>
  ) : null;
}
export function useEntries(id: string) {
  const cases = usePending(id);
  const thread = useThread(id);
  const raw = useSyncExternalStore(
    subscribe,
    () => snapshot(id),
    () => null,
  );
  try {
    return [...cases, ...withActions(parseEntries(raw), thread)].sort((a, b) =>
      b.at.localeCompare(a.at),
    );
  } catch {
    return [];
  }
}
function projectReplies(work: Workspace | null, entries: ReturnType<typeof useEntries>) {
  return work
    ? shortcuts.map((item) => ({ ...item, keywords: [], text: '' }))
    : brief(work, entries);
}
function issueCount(work: Workspace) {
  return work.issues.filter((issue) => issue.status !== 'closed').length;
}
export function Desk({ work: source, panel }: { work: Workspace | null; panel?: boolean }) {
  const work = useLocalPlan(source);
  const id = work?.id ?? '';
  const entries = useEntries(id);
  const replies = projectReplies(work, entries);
  const thread = useThread(id);
  const content = panel ? (
    <>
      {work ? <Clock work={work} /> : null}
      <DospNotch key={id} replies={replies} />
    </>
  ) : (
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
  return work ? (
    <Studio panel={panel} key={work.id} ctx={{ work, entries, thread }}>
      {content}
    </Studio>
  ) : (
    content
  );
}
