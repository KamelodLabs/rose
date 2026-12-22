import { InspectionSources } from './inspection-sources';
import { asksDelay, comparesPlan } from '@rose/plan-review/progress';
import { ProgressBoard } from '@/shared/ui/progress-board';
import { asksBudget } from '@rose/plan-review/budget';
import { BudgetResult } from './budget-result';
import { Maintenance } from './maintenance';
import { asksResources } from '@rose/plan-review';
import { ResourceResult } from '@/shared/ui/resources';
import { AuditReply } from './audit';
import { MonitorReply } from './monitor';
import { ReportBuilder } from '@/shared/ui/report-builder';
import { asksFiles } from '@/shared/workspace/library';
import { FileAnswer } from './file-answer';
import { ReportPhotos } from '@/shared/ui/report-photos';
import { open } from '@/shared/workspace/workday';
import { Orb } from '@/shared/ui/orb';
import { Composer } from './composer';
import { Mast, Row, dateLabel } from '@/shared/ui/section';
import { Sheet } from '@/shared/ui/picker';
import { Reveal } from '@/shared/ui/reveal';
import { History, Review } from './review';
import {
  sharedNotices,
  personalNotes,
  consultation,
  entries,
  propose,
  kinds,
  type Entry,
  type Kind,
} from '@/shared/workspace/agent';
import { useState } from 'react';
import { Keyboard, Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useWorkspace } from '@/shared/workspace/provider';
import {
  conversationLog,
  answer,
  update,
  changeTask,
  impactTask,
  fieldMember,
  totalsQuery,
  sourceReports,
  type Project,
  type Report,
} from '@/shared/workspace/model';
import { useTheme } from '@/shared/theme/theme-provider';

import { Button } from '@/shared/ui/button';
import { AppText } from '@/shared/ui/text';

import { Icon } from '@/shared/ui/icon';
import { WorkspacePanes, useWideWorkspace, Screen, Stack } from '@/shared/ui/screen';

export function AssistantScreen() {
  const { task, state } = useWorkspace();
  if (state.actor !== undefined) return <MemberBrief key={state.actor + ':' + task.title} />;
  return <LocalAgent />;
}

function MemberBrief() {
  const { state, project, task } = useWorkspace();
  const [saved, choose] = useState<Entry>();
  const query = saved?.prompt ?? 'Resumen';
  const [restricted, warn] = useState(false);
  function ask(kind: Kind, value: string) {
    Keyboard.dismiss();
    warn(kind !== 'consulta');
    if (kind === 'consulta')
      choose(
        consultation(
          {
            ...project,
            selected: saved?.task ?? project.selected,
            history: [...sharedNotices(project), ...(saved ? [saved] : [])],
          },
          value,
          name,
        ),
      );
  }
  const name = project.history?.[state.actor!]?.body ?? 'Equipo';
  const role = fieldMember(state)
    ? 'Ejecución'
    : state.role === 'reviewer'
      ? 'Revisión'
      : 'Lectura';
  return (
    <Screen footer={<Composer compact queryOnly send={ask} />}>
      <Mast
        destination
        title="Dosp"
        subtitle={name + ' · ' + task.title + ' · ' + role}
        action={<Orb size={60} />}
      />
      {restricted && (
        <AppText accessibilityRole="alert">
          Este perfil solo permite consultas en Dosp. No se realizaron cambios.
        </AppText>
      )}
      <Sources query={query} saved={saved} />
      <Stack>
        {[
          'Resumen',
          'Solo mi frente',
          'Recordatorios',
          'Último avance',
          'Evidencias',
          'Bloqueos',
          'Incidencias',
          'Impacto',
        ]
          .filter((item) => item !== query)
          .map((item) => (
            <Row key={item} label={item} onPress={() => ask('consulta', item)} icon="arrow-right" />
          ))}
      </Stack>
    </Screen>
  );
}

function sourceLabel(report: Report) {
  const status =
    report.mode === 'Incidencia'
      ? open(report)
        ? 'Abierta'
        : 'Cerrada'
      : (report.reviews?.[0]?.status ?? 'Pendiente de revisión');
  return [
    report.title,
    status,
    report.mode === 'Avance' ? report.quantity + ' ' + report.unit : undefined,
    report.authorName,
    dateLabel(report.date),
  ]
    .filter(Boolean)
    .join(' · ');
}
function citation(project: Project, entry: Entry | undefined, blocked: boolean, query: string) {
  const count = entry?.sourceCount ?? project.tasks.length;
  if (blocked) return { label: 'Plan de obra · Tareas: ' + count, date: '' };
  const valid = entry
    ? project.reports.find((r) =>
        entry.sourceId ? r.reportId === entry.sourceId : r.date === entry.reference,
      )
    : sourceReports(project, query)[0];
  if (!valid) return { label: 'Bitácora · Sin reporte vinculado', date: 'journal' };
  return {
    report: valid,
    label: sourceLabel(valid),
    date: valid.reportId ?? valid.date,
  };
}
function captureAction(evidence: boolean, blocked: boolean) {
  if (evidence) return 'Adjuntar evidencia en campo';
  return blocked ? 'Revisar bloqueo en campo' : 'Registrar avance';
}
function SourceNotice({ rows, saved }: { rows: Report[]; saved?: Entry }) {
  if (!saved) return null;
  if (rows.length < (saved.sourceIds?.length ?? 0))
    return <AppText>Hay fuentes que ya no están disponibles.</AppText>;
  if (!rows.some((r) => Date.parse(r.reviews?.[0]?.date ?? '') > Date.parse(saved.created)))
    return null;
  return <AppText>Hubo revisiones posteriores. Las fuentes muestran el estado actual.</AppText>;
}
function MoreSources({ rows }: { rows: Report[] }) {
  const [page, setPage] = useState(0);
  const start = 1 + page * 6;
  const [expanded, toggle] = useState(false);
  const { openRecord } = useWorkspace();
  const router = useRouter();
  if (rows.length < 2) return null;
  return (
    <Stack>
      <Button
        variant="quiet"
        label={expanded ? 'Ocultar registros' : 'Revisar ' + rows.length + ' registros'}
        onPress={() => toggle(!expanded)}
      />
      {expanded &&
        rows.slice(start, start + 6).map((r) => (
          <Row
            icon="file-text"
            key={r.reportId ?? r.date}
            label={r.quantity + ' ' + r.unit + ' · ' + (r.reviews?.[0]?.status ?? 'Pendiente')}
            detail={[r.title, r.authorName, dateLabel(r.date)].filter(Boolean).join(' · ')}
            onPress={() => {
              openRecord(r.reportId ?? r.date);
              router.push('/drive');
            }}
          />
        ))}
      {expanded && rows.length > 7 && (
        <>
          <AppText accessibilityLiveRegion="polite">
            {start + 1}–{Math.min(start + 6, rows.length)} de {rows.length}
          </AppText>
          {page > 0 && <Button label="Anteriores" onPress={() => setPage(page - 1)} />}
          {start + 6 < rows.length && (
            <Button label="Siguientes" onPress={() => setPage(page + 1)} />
          )}
        </>
      )}
    </Stack>
  );
}
function additional(project: Project, saved: Entry | undefined, query: string) {
  if (!saved) return totalsQuery(query) ? sourceReports(project, query) : [];
  if (!saved.sourceIds?.length) return [];
  const byId = new Map(project.reports.map((r) => [r.reportId, r]));
  return saved.sourceIds.flatMap((id) => byId.get(id) ?? []);
}
function Measurements({ query, saved, rows }: { query: string; saved?: Entry; rows: Report[] }) {
  return <MoreSources key={saved?.created ?? query} rows={rows} />;
}
function DelayAnswer({ entry }: { entry: Entry }) {
  const { project, commit, openRecord } = useWorkspace();
  const router = useRouter();
  const activity = project.tasks[entry.task];
  const source = citation(project, entry, false, entry.prompt);
  return (
    <Stack>
      <AppText variant="mono" tone="accent">
        {entry.prompt}
      </AppText>
      <AppText accessibilityLiveRegion="polite" variant="heading">
        {entry.body}
      </AppText>
      {activity ? (
        <Row
          label={'Programa · ' + activity.title}
          detail={activity.due ? 'Fin actual · ' + dateLabel(activity.due) : 'Sin fecha'}
          onPress={() => {
            commit((s) => update(s, { selected: entry.task }));
            router.push('/programa');
          }}
        />
      ) : (
        <AppText>La actividad ya no está disponible.</AppText>
      )}
      {source.report && (
        <Row
          label={source.label}
          detail="Abrir registro"
          onPress={() => {
            openRecord(source.date);
            router.push('/drive');
          }}
        />
      )}
    </Stack>
  );
}
function DocumentSources({ query, saved }: { query: string; saved?: Entry }) {
  return (
    <FileAnswer
      key={query}
      prompt={query}
      index={saved?.scope === 'project' ? undefined : saved?.task}
    />
  );
}
function Sources({ query, saved }: { query: string; saved?: Entry }) {
  if (saved?.inspectionIds)
    return <InspectionSources ids={saved.inspectionIds} body={saved.body} />;
  if (asksFiles(query)) return <DocumentSources query={query} saved={saved} />;

  if (saved?.scope === 'project' && asksBudget(query))
    return <BudgetResult key={saved.created} prompt={query} />;
  if (asksResources(query)) return <ResourceResult saved={saved} />;
  if (saved && asksDelay(query)) return <DelayAnswer entry={saved} />;
  return <FieldSources query={query} saved={saved} />;
}
function PersonalNotes({ saved }: { saved?: Entry }) {
  const { project, state } = useWorkspace();
  const notes = personalNotes(project, saved?.task ?? project.selected, state.actor !== undefined);
  if (!notes) return null;
  return (
    <Stack>
      <AppText variant="mono" tone="accent">
        Memoria personal · Solo en este dispositivo
      </AppText>
      <AppText>{notes}</AppText>
    </Stack>
  );
}
function canCapture(state: Parameters<typeof fieldMember>[0], project: Project, query: string) {
  return (
    !comparesPlan(query) &&
    (state.actor === undefined || fieldMember(state)) &&
    impactTask(project, query) === project.tasks[project.selected]
  );
}
function FieldSources({ query, saved }: { query: string; saved?: Entry }) {
  const router = useRouter();
  const { project, task, openRecord, commit, state } = useWorkspace();
  const { colors, spacing } = useTheme();
  const blocked = /bloque|riesgo/i.test(query);
  const evidence = /evidencia|foto|documento/i.test(query);
  const rows = additional(project, saved, query);
  const source = citation(project, saved, blocked, query);
  const showCapture = canCapture(state, project, query);
  const action = captureAction(evidence, task.blocked);
  return (
    <Stack>
      <Stack>
        <AppText variant="mono" tone="accent">
          {query}
        </AppText>
        <AppText accessibilityLiveRegion="polite" variant="heading">
          {saved?.body ?? answer(project, query)}
        </AppText>
        <PersonalNotes saved={saved} />
        <SourceNotice rows={rows} saved={saved} />
        {source.report && <ReportPhotos report={source.report} />}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={blocked ? 'Abrir plan de obra' : 'Abrir bitácora'}
          onPress={() => {
            if (!blocked) openRecord(source.date);
            router.push(blocked ? '/programa' : '/drive');
          }}
          style={({ pressed }) => ({
            minHeight: 48,
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.sm,
            borderTopWidth: 1,
            borderColor: colors.line,
            opacity: pressed ? 0.65 : 1,
          })}
        >
          <Icon name={blocked ? 'layers' : 'file-text'} color={colors.onContext} size={18} />
          <AppText variant="small" style={{ flex: 1 }}>
            Fuente: {source.label}
          </AppText>
          <Icon name="arrow-right" color={colors.onContext} size={18} />
        </Pressable>
        <Measurements query={query} saved={saved} rows={rows} />
      </Stack>

      {showCapture && (
        <Button
          label={action}
          icon={evidence ? 'image' : 'workflow'}
          onPress={() => {
            commit((s) =>
              changeTask(s, {
                mode: evidence ? 'Evidencia' : task.blocked ? 'Incidencia' : 'Avance',
              }),
            );
            router.push('/campo');
          }}
        />
      )}
    </Stack>
  );
}

function ReminderAnswer({ entry }: { entry: Entry }) {
  const router = useRouter();
  return (
    <Stack>
      <AppText variant="mono" tone="accent">
        {entry.prompt}
      </AppText>
      <AppText accessibilityLiveRegion="polite" variant="heading">
        {entry.body}
      </AppText>
      <Button variant="secondary" label="Ver agenda en Inicio" onPress={() => router.push('/')} />
    </Stack>
  );
}
function Reply({ entry, current }: { entry: Entry | undefined; current: number }) {
  if (entry?.audit) return <AuditReply entry={entry} key={entry.created} />;
  if (entry?.monitor) return <MonitorReply entry={entry} key={entry.created} />;
  if (entry?.periodReport) return <ReportBuilder entry={entry} key={entry.created} />;
  return <StandardReply entry={entry} current={current} />;
}
function StandardReply({ entry, current }: { entry?: Entry; current: number }) {
  if (entry?.kind === 'consulta' && /recordatorio|alerta/i.test(entry.prompt))
    return <ReminderAnswer entry={entry} />;
  return (
    <Reveal key={current}>
      {entry && entry.kind !== 'consulta' ? (
        <Review entry={entry} index={current} />
      ) : (
        <Stack>
          <Sources query={entry?.prompt || 'Resumen'} saved={entry} />
          {entry && comparesPlan(entry.prompt) && <ProgressBoard />}
        </Stack>
      )}
    </Reveal>
  );
}
function activeReply(project: Project, focused: number | null, fallback: number) {
  if (focused === -1) return -1;
  if (focused !== null && entries(project)[focused]?.task === project.selected) return focused;
  return fallback;
}
function showTaskTools(wide: boolean, count: number) {
  return !wide || count > 0;
}
function useTaskDraft(task: Project['tasks'][number]) {
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const key = task.activityId ? 'id:' + task.activityId : 'title:' + task.title;
  return {
    text: drafts[key] ?? '',
    write: (value: string) => setDrafts((previous) => ({ ...previous, [key]: value })),
  };
}
function historyLabel(count: number) {
  return count ? 'Historial · ' + count : 'Historial';
}
function toolKey(project: Project, index: number) {
  return project.link?.id ?? index;
}
function LocalAgent() {
  const wide = useWideWorkspace();
  const { project, task, commit, focus, focused, state } = useWorkspace();
  const { colors } = useTheme();
  const draft = useTaskDraft(task);
  const [history, set] = useState(false);
  const log = entries(project);
  const conversations = conversationLog(project);
  const waiting = conversations.filter(
    ({ item }) => item.status === 'review' || item.status === 'paused',
  ).length;
  const thread = conversations.filter(
    ({ item }) => item.task === project.selected || item.scope === 'project',
  );
  const showTools = showTaskTools(wide, conversations.length);
  const current = activeReply(project, focused, thread.at(-1)?.index ?? -1);
  const entry = log[current];
  function send(kind: Kind, value: string) {
    Keyboard.dismiss();
    commit((s) => propose(s, kind, value));
    focus(log.length);
  }
  function choose(index: number) {
    const selected = log[index]!.task;
    commit((s) => (project.selected === selected ? s : update(s, { selected })));
    focus(index);
    set(false);
  }
  return (
    <WorkspacePanes
      support={
        <Conversations choose={choose} current={current} count={conversations.length} send={send} />
      }
    >
      <Screen
        key={project.selected}
        footer={<Composer draft={draft} compact={entry?.status === 'review'} send={send} />}
      >
        <Mast
          destination
          title="Dosp"
          subtitle={project.name + ' · ' + task.title}
          action={<Orb size={76} />}
        />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
          <Maintenance key={toolKey(project, state.active)} />
          <Button
            label="Resumen de toda la obra"
            variant="quiet"
            onPress={() => send('consulta', 'Resumen de la obra')}
          />
        </View>
        <View
          style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
        >
          <AppText variant="label" tone="muted">
            {entry
              ? new Date(entry.created).toLocaleString('es', {
                  day: 'numeric',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : 'LECTURA DE OBRA'}
          </AppText>
          {!wide && (
            <Button
              label={historyLabel(waiting)}
              variant="quiet"
              icon="clock"
              disabled={!conversations.length}
              onPress={() => set(true)}
            />
          )}
        </View>
        <Reply entry={entry} current={current} />
        {!entry && showTools && (
          <Stack>
            <AppText variant="heading">Para esta tarea</AppText>
            <Row label="Preparar informe" icon="file-text" onPress={() => send('informe', '')} />
            <Row label="Crear recordatorio" icon="clock" onPress={() => send('aviso', '')} />
          </Stack>
        )}
        {!wide &&
          thread
            .filter((e) => e.index !== current)
            .slice(-3)
            .reverse()
            .map(({ item, index }) => (
              <Pressable
                key={index}
                onPress={() => choose(index)}
                accessibilityRole="button"
                style={{
                  paddingVertical: 12,
                  gap: 8,
                  borderTopWidth: 1,
                  borderTopColor: colors.line,
                }}
              >
                <AppText variant="label" tone="muted">
                  {dateLabel(item.created)} · {kinds[item.kind]}
                </AppText>
                {!!item.prompt && <AppText numberOfLines={2}>{item.prompt}</AppText>}
                {item.body !== item.prompt && (
                  <AppText numberOfLines={2} tone="primary">
                    {item.body}
                  </AppText>
                )}
              </Pressable>
            ))}
        {history && (
          <Sheet fullHeight title="Conversaciones" close={() => set(false)}>
            <History select={choose} />
          </Sheet>
        )}
      </Screen>
    </WorkspacePanes>
  );
}

function Conversations({
  choose,
  current,
  count,
  send,
}: {
  choose: (index: number) => void;
  current: number;
  count: number;
  send: (kind: Kind, value: string) => void;
}) {
  const { project, focus } = useWorkspace();
  return (
    <>
      <Mast title="Conversaciones" subtitle={project.name} />
      {count ? (
        <>
          <Button
            label="Ver estado actual"
            variant="quiet"
            onPress={() => focus(-1)}
            disabled={current === -1}
          />
          <History select={choose} current={current} />
        </>
      ) : (
        <Stack>
          <AppText tone="muted">Tus consultas y propuestas de esta obra aparecerán aquí.</AppText>
          <Row icon="file-text" label="Preparar informe" onPress={() => send('informe', '')} />
          <Row icon="clock" label="Crear recordatorio" onPress={() => send('aviso', '')} />
        </Stack>
      )}
    </>
  );
}
