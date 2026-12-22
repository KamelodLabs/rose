import { fieldMeasure, countLabel } from '@/shared/lib/record-labels';
import { loadThread, saveThread, type Thread } from './thread';
import type { RevisionChanges } from '@/features/schedule';
export type Workspace = {
  today?: string;
  plan?: {
    scope?: string;
    start?: string | null;
    name?: string;
    title: string;
    days: number;
    rows: { id?: string; after?: string[]; name: string; startDay: number; durationDays: number }[];
    changes?: RevisionChanges;
  };
  id: string;
  name: string;
  activities: { name: string; program: string; critical: boolean; underWay: boolean }[];
  issues: {
    assignee?: string | null;
    photos?: string[];
    number: number;
    title: string;
    place: string;
    status: string;
  }[];
};
export type Entry = {
  sourceKey?: string;
  type: 'campo' | 'alerta';
  title: string;
  body: string;
  progress?: number;
  activity?: string;
  control?: boolean;
  level?: string;
  closed?: boolean;
};
export type RecordEntry = Entry & { id: string; at: string };
const key = (id: string) => 'duspine/journal/v1/' + id;
export function snapshot(id: string) {
  try {
    return localStorage.getItem(key(id));
  } catch {
    return null;
  }
}
export function parseEntries(raw: string | null): RecordEntry[] {
  const data = JSON.parse(raw ?? '[]');
  if (
    !Array.isArray(data) ||
    data.some((row) => !row?.id || typeof row.title !== 'string' || typeof row.body !== 'string')
  )
    throw new Error('Registro no válido');
  return data;
}
function title(kind: string) {
  if (kind === 'reminder') return 'Recordatorio';
  return kind === 'alert' ? 'Aviso de Dosp' : 'Plan de trabajo';
}
function fieldEntry(g: Thread['goals'][number]): RecordEntry {
  return {
    id: g.id,
    title: g.activity ? JSON.parse(g.activity)[1] : 'Nota de Dosp',
    type: 'campo',
    activity: g.activity,
    progress: g.progress,
    body: g.body,
    at: g.confirmedAt ?? g.at,
  };
}
export function withActions(records: RecordEntry[], thread: Thread) {
  const result = [...records];
  for (const g of thread.goals) {
    if (g.stage === 'cancelled' || g.stage === 'review') continue;
    if (g.kind === 'field') {
      result.push(fieldEntry(g));
      continue;
    }
    const due = g.kind === 'reminder' && g.delivered;
    const planned = ['tasks', 'alert'].includes(g.kind);
    if (!due && !planned) continue;
    result.push({
      id: g.id,
      title: title(g.kind),
      type: 'alerta',
      body: g.body,
      level: 'Normal',
      at: due || g.confirmedAt || g.at,
      closed: g.closed,
    });
  }
  return result.sort((a, b) => b.at.localeCompare(a.at));
}
export function readEntries(id: string) {
  return withActions(parseEntries(snapshot(id)), loadThread(id));
}
function persist(id: string, entries: RecordEntry[]) {
  localStorage.setItem(key(id), JSON.stringify(entries));
  window.dispatchEvent(new Event('journal'));
}
export function appendMobile(id: string, rows: RecordEntry[]) {
  const saved = parseEntries(snapshot(id));
  const known = new Set(saved.map((r) => r.sourceKey));
  for (const row of rows) {
    if (!row.sourceKey || known.has(row.sourceKey))
      throw Error('Se detectaron duplicados. Revisa de nuevo el paquete.');
    known.add(row.sourceKey);
  }
  persist(id, [...rows, ...saved]);
}
export function appendEntry(id: string, value: Entry) {
  persist(id, [
    { ...value, id: crypto.randomUUID(), at: new Date().toISOString() },
    ...parseEntries(snapshot(id)),
  ]);
}
export function toggleAlert(id: string, record: string) {
  const thread = loadThread(id);
  if (thread.goals.some((g) => g.id === record)) {
    saveThread(id, {
      ...thread,
      goals: thread.goals.map((g) => (g.id === record ? { ...g, closed: !g.closed } : g)),
    });
    return;
  }
  persist(
    id,
    parseEntries(snapshot(id)).map((row) =>
      row.id === record && row.type === 'alerta' ? { ...row, closed: !row.closed } : row,
    ),
  );
}
function list(labels: string[]) {
  return labels.slice(0, 4).join(' · ');
}
export function brief(work: Workspace | null, entries: RecordEntry[]) {
  if (!work)
    return [
      {
        label: 'Primera obra',
        prompt: '¿Cómo comienzo?',
        keywords: ['obra', 'comenzar', 'programa', 'crear'],
        text: 'Crea una obra con su nombre. Después podrás cargar el programa o documentar la primera incidencia.',
        link: { href: '/programa', label: 'Crear obra' },
      },
    ];
  const { activities, issues, name } = work;
  const open = issues.filter((issue) => issue.status !== 'closed');
  const ongoing = activities.filter((a) => a.underWay);
  const notes = entries.filter((e) => e.type === 'campo');
  const alerts = entries.filter((e) => e.type === 'alerta' && !e.closed);
  return [
    {
      label: 'Plan de hoy',
      prompt: '¿Qué actividades están en curso?',
      keywords: ['programa', 'hoy', 'actividad', 'tarea', 'plan'],
      text: activities.length
        ? `${name} · Programadas para hoy: ${ongoing.length} de ${activities.length}. ${list(ongoing.map((a) => a.name))}`
        : 'No hay actividades vigentes. Importa un programa para consultar fechas.',
      link: { href: '/programa', label: 'Ver programa' },
    },
    {
      label: 'Incidencias',
      prompt: '¿Qué incidencias siguen abiertas?',
      keywords: ['inciden', 'foto', 'evidencia', 'problema'],
      text: `${name} · ${countLabel(open.length, 'incidencia', 'incidencias')} sin cerrar. ${list(open.map((i) => i.title + ' · ' + i.place))}`,
      link: { href: '/evidencia', label: 'Revisar evidencia' },
    },
    {
      label: 'Bitácora',
      prompt: '¿Cuál es el último avance?',
      keywords: ['avance', 'campo', 'bitacora', 'reporte'],
      text: notes[0]
        ? `${name} · Último registro de campo: ${notes[0].title} · ${fieldMeasure(notes[0].progress)} — ${notes[0].body}`
        : 'Todavía no hay registros de campo en este navegador.',
      link: { href: '/campo', label: 'Registrar avance' },
    },
    {
      label: 'Alertas',
      prompt: '¿Qué alertas requieren atención?',
      keywords: ['alerta', 'riesgo', 'atencion'],
      text: `${name} · ${countLabel(alerts.length, 'alerta pendiente', 'alertas pendientes')}. ${list(alerts.map((a) => a.title))}`,
      link: { href: '/alertas', label: 'Gestionar alertas' },
    },
  ];
}
