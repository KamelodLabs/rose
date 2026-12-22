import type { Attachment, Project, Report, Task, Workspace } from './model';
import type { Entry } from './agent';

import { team, includeTeam, memberId } from './coordination';
export const identity = () =>
  Date.now().toString(36) +
  '-' +
  Math.random().toString(36).slice(2) +
  Math.random().toString(36).slice(2);

function linkChanges(p: Project, tasks: Task[]) {
  const ids = new Map(p.tasks.map((t, i) => [t.activityId ?? t.title, tasks[i]!.activityId!]));
  return p.history?.map((e) =>
    e.dateChanges
      ? { ...e, dateChanges: e.dateChanges.map((c) => ({ ...c, id: ids.get(c.id) ?? c.id })) }
      : e,
  );
}
function migrate(p: Project) {
  if (p.link && p.tasks.every((t) => t.activityId) && p.reports.every((r) => r.reportId)) return p;
  const tasks = p.tasks.map((t) => (t.activityId ? t : { ...t, activityId: identity() }));
  const reports = p.reports.map((r) => ({
    ...r,
    reportId: r.reportId ?? identity(),
    activityId: r.activityId ?? tasks.find((t) => t.title === r.title)?.activityId,
  }));
  return {
    ...p,
    history: linkChanges(p, tasks),
    tasks,
    reports,
    link: p.link ?? { id: identity(), version: 0, signature: '' },
  };
}
export function identify(state: Workspace) {
  const projects = state.projects.map((p, i) =>
    i === state.active && !p.privateCopy ? migrate(p) : p,
  );
  return projects.every((p, i) => p === state.projects[i]) ? state : { ...state, projects };
}

function inspectionSources(ids?: string[]) {
  return ids ? { inspectionIds: ids } : {};
}
function turns(p: Project) {
  return (p.history ?? [])
    .filter(
      (e) =>
        e.kind === 'consulta' ||
        e.kind === 'fecha' ||
        !!e.monitor ||
        e.periodReport ||
        (e.kind === 'aviso' && e.sharedReminder),
    )
    .map((e) => ({
      taskId: p.tasks[e.task]!.activityId!,
      created: e.created,
      prompt: e.prompt,
      // Earlier clients appended local notes to the stored answer.
      body: e.kind === 'consulta' ? e.body.split('\nMemoria: ', 1)[0]! : e.body,
      kind: e.kind,
      ...(e.audit ? { audit: e.audit } : {}),
      ...(e.monitor ? { monitor: e.monitor } : {}),
      ...(e.reportDraft ? { reportDraft: e.reportDraft } : {}),
      alarm:
        e.kind === 'aviso'
          ? { date: e.date, time: e.time, timeZone: e.timeZone, interval: e.interval }
          : undefined,
      status: e.status,
      original: e.original,
      scope: e.scope ?? (/\bobra\b/i.test(e.prompt) ? 'project' : 'task'),
      ...inspectionSources(e.inspectionIds),
      sourceIds: e.sourceIds,
      dateChanges: e.dateChanges,
      reportId: e.sourceId ?? p.reports.find((r) => r.date === e.reference)?.reportId,
    }));
}
function exportPhoto(read: (uri: string) => string) {
  return ({ name, uri, image, folder, taskId, version, added, filing, marks }: Attachment) => ({
    marks,
    filing,
    taskId,
    version,
    added,
    name,
    image,
    folder,
    data: read(uri),
  });
}
export function publishable(p: Project, read: (uri: string) => string) {
  const file = exportPhoto(read);
  return {
    id: p.link!.id,
    site: p.site,
    members: team(p),
    rates: p.rates,
    planning: p.planning,
    digests: p.digests,
    claims: p.claims,
    threads: p.threads,
    name: p.name,
    turns: turns(p),
    tasks: p.tasks.map(
      ({
        activityId,
        title,
        due,
        blocked,
        owner,
        duration,
        milestone,
        after,
        baseline,
        done,
        plan,
      }) => ({
        plan,
        duration,
        milestone,
        after,
        baseline,
        done,
        id: activityId!,
        title,
        due,
        blocked,
        owner,
      }),
    ),
    reports: p.reports.map((r) => ({
      mode: r.mode,
      issue: r.issue,
      authorId: r.authorId,
      authorName: r.authorName,
      id: r.reportId!,
      taskId: r.activityId!,
      title: r.title,
      date: r.date,
      quantity: r.quantity,
      unit: r.unit,
      note: r.note,
      shiftLog: r.shiftLog,
      blocked: r.blocked,
      files: r.files.map(file),
      reviews: r.reviews,
    })),
    documents: p.documents.map(file),
    reminders: (p.history ?? [])
      .filter((e) => e.kind === 'aviso' && ['confirmed', 'done'].includes(e.status))
      .map((e) => ({
        taskId: p.tasks[e.task]!.activityId!,
        body: e.body,
        date: e.date,
        time: e.time,
        interval: e.interval,
        suspended: e.suspended,
        timeZone: e.timeZone,
        created: e.created,
        done: e.status === 'done',
      })),
  };
}
type Payload = ReturnType<typeof publishable>;
export type Remote = { project: Payload; version: number };
export const signature = (p: Project) => JSON.stringify(publishable(p, (uri) => uri));
export function stageUpload(p: Project): Project {
  if (p.outbox) {
    // Only a definitive validation rejection can be replaced. A lost response must replay its ID.
    if (!p.outbox.rejected || signature(p) === signature(p.outbox.snapshot)) return p;
    const corrected = { ...p, outbox: undefined };
    return signature(corrected) === p.link!.signature ? corrected : stageUpload(corrected);
  }
  return { ...p, outbox: { operation: identity(), snapshot: p } };
}
export function ackUpload(p: Project, version: number): Project {
  const snapshot = p.outbox!.snapshot;
  return {
    ...p,
    outbox: undefined,
    link: { id: p.link!.id, version, signature: signature(snapshot) },
  };
}
export function reconcile(p: Project, version: number) {
  const link = p.link!;
  if (link.signature !== signature(p)) return link.version === version ? 'push' : 'conflict';
  if (version < link.version) return 'conflict';
  return link.version === version ? 'idle' : 'pull';
}
function activity(data: Payload['tasks'][number], old?: Task): Task {
  const { id, ...task } = data;
  return {
    note: '',
    files: [],
    quantity: '',
    unit: '',
    ...old,
    ...task,
    baseline: task.baseline,
    plan: task.plan,
    after: task.after,
    done: task.done,
    duration: task.duration,
    milestone: task.milestone,
    owner: task.owner,
    activityId: id,
  };
}
type SaveFile = (data: string, name: string) => string;
type Files = { save: SaveFile; read: (uri: string) => string };
function importFiles(
  files: Payload['documents'],
  { save, read }: Files,
  previous: Attachment[] = [],
) {
  const used = new Set<string>();
  return files.map(({ data, ...f }, i) => {
    const matches = (prev: Attachment) =>
      !used.has(prev.uri) &&
      prev.name === f.name &&
      prev.version === f.version &&
      read(prev.uri) === data;
    const direct = previous[i];
    const prev = direct && matches(direct) ? direct : previous.find(matches);
    const uri = prev?.uri ?? save(data, f.name);
    used.add(uri);
    return { ...f, uri };
  });
}
function report(r: Payload['reports'][number], save: Files, old?: Report): Report {
  const { id, taskId, files, ...data } = r;
  return {
    due: '',
    ...old,
    ...data,
    activityId: taskId,
    reportId: id,
    files: importFiles(files, save, old?.files),
  };
}

function conversationSchedule(turn: Payload['turns'][number]) {
  return {
    audit: turn.audit,
    monitor: turn.monitor,
    reportDraft: turn.reportDraft,
    periodReport: turn.kind === 'informe' || undefined,
    date: turn.created.slice(0, 10),
    interval: 0,
    ...(turn.alarm ? { ...turn.alarm, sharedReminder: true } : {}),
  };
}
function conversations(old: Project | undefined, project: Payload, tasks: Task[]) {
  const history = [...(old?.history ?? [])];
  for (const turn of project.turns ?? []) {
    const task = tasks.findIndex((t) => t.activityId === turn.taskId);
    if (task < 0) continue;
    const index = history.findIndex((e) => e.created === turn.created && e.kind === turn.kind);
    const entry: Entry = {
      kind: turn.kind,
      inspectionIds: turn.inspectionIds,
      sourceIds: turn.sourceIds,
      dateChanges: turn.dateChanges,
      sourceId: turn.reportId,
      status: turn.status,
      task,
      body: turn.body,
      prompt: turn.prompt,
      created: turn.created,
      original: turn.original,
      ...conversationSchedule(turn),
      reference: project.reports.find((r) => r.id === turn.reportId)?.date ?? '',
      scope: turn.scope === 'project' ? 'project' : 'task',
    };
    history[index < 0 ? history.length : index] = { ...history[index], ...entry };
  }
  return history;
}
function reminders(old: Project | undefined, project: Payload, tasks: Task[]) {
  const history = conversations(old, project, tasks);
  for (const r of project.reminders ?? []) {
    const task = tasks.findIndex((t) => t.activityId === r.taskId);
    if (task < 0) continue;
    const index = history.findIndex((e) => e.kind === 'aviso' && e.created === r.created);
    history[index < 0 ? history.length : index] = {
      kind: 'aviso',
      status: r.done ? 'done' : 'confirmed',
      task,
      sharedReminder: history[index]?.sharedReminder,
      prompt: history[index]?.sharedReminder ? history[index]!.prompt : r.body,
      body: r.body,
      created: r.created,
      original: '',
      date: r.date,
      time: r.time,
      interval: r.interval,
      suspended: r.suspended,
      timeZone: r.timeZone,
      reference: '',
    };
  }
  return history;
}
// A synced roster is authoritative. Only older local workspaces infer profiles from history.
function syncedTeam(project: Payload) {
  return project.members?.map(memberId) ?? [];
}
export function receive(
  old: Project | undefined,
  { project, version }: Remote,
  write: SaveFile,
  read: (uri: string) => string,
): Project {
  const save = { save: write, read };
  const previousTasks = new Map(old?.tasks.map((t) => [t.activityId, t]));
  const previousReports = new Map(old?.reports.map((r) => [r.reportId, r]));
  const tasks = project.tasks.map((t) => activity(t, previousTasks.get(t.id)));
  if (!tasks.length || old?.tasks.some((t, i) => tasks[i]?.activityId !== t.activityId))
    throw Error('Incompatible activity order');
  const next: Project = {
    ...old,
    name: project.name,
    site: project.site,
    tasks,
    selected: old?.selected ?? 0,
    documents: importFiles(project.documents, save, old?.documents),
    reports: project.reports.map((r) => report(r, save, previousReports.get(r.id))),
    members: syncedTeam(project),
    rates: project.rates,
    planning: project.planning,
    digests: project.digests,
    threads: project.threads,
    claims: project.claims,
    history: includeTeam(reminders(old, project, tasks), project.members),
    link: { id: project.id, version, signature: '' },
  };
  next.link!.signature = signature(next);
  return next;
}

// Refresh the picker without sending edits from a different workspace.
export function refreshInactive(
  old: Project,
  remote: Remote,
  write: SaveFile,
  read: Files['read'],
) {
  if (!old.link || old.privateCopy || old.outbox || old.link.id !== remote.project.id) return old;
  if (remote.version <= old.link.version || reconcile(old, remote.version) !== 'pull') return old;
  return receive(old, remote, write, read);
}

// A pending upload must still see its remote snapshot, even if the base version matches.
export function knownVersions(state: Workspace) {
  const entries = state.projects.flatMap((p) =>
    p.link && p.link.version > 0 && !p.privateCopy && !p.outbox
      ? [[p.link.id, p.link.version] as const]
      : [],
  );
  if (!entries.length) return {};
  const value = encodeURIComponent(JSON.stringify(Object.fromEntries(entries)));
  return value.length <= 4096 ? { 'x-duspine-known': value } : {};
}
