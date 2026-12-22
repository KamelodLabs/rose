import { outline, togglePhase, type Phase } from '@rose/plan-review';
import { useTheme } from '@/shared/theme/theme-provider';
import { ReviewOptions, riskLabels } from './versions';
import { useWeek, WeekHeader, WeekRow } from './week';
import { Discussion } from '@/shared/ui/discussion';
import { type ReactNode, useMemo, useState } from 'react';
import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Mast, Choices, Row, dateLabel } from '@/shared/ui/section';
import { DayPicker, Sheet } from '@/shared/ui/picker';
import { usePage } from '@/shared/ui/pages';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { AppText } from '@/shared/ui/text';
import { WorkspacePanes, useWideWorkspace, Screen } from '@/shared/ui/screen';
import { today } from '@/shared/workspace/agent';
import { useWorkspace } from '@/shared/workspace/provider';
import {
  addTask,
  dateProposal,
  recentReports,
  changeTask,
  update,
  type Task,
} from '@/shared/workspace/model';
import { impact } from '@/shared/workspace/workday';
import { start, frontOf, visible } from '@/shared/workspace/planning';
import { Filters, PlanningInfo, reset } from './filters';
import { assignName, pendingInvite } from '@/shared/workspace/operations';
import { Owner, Team, AssigneeInput } from './team';
import { ImportSchedule } from './import';

function NewTask({ close }: { close: () => void }) {
  const { state, commit, project } = useWorkspace();
  const [title, set] = useState('');
  const [owner, choose] = useState('');
  const [date, pick] = useState('');
  const [importing, toggle] = useState(false);
  const invalid = addTask(state, title, date) === state;
  if (importing) return <ImportSchedule close={() => toggle(false)} done={close} />;
  return (
    <Sheet title="Nueva actividad" close={close}>
      <Input
        label="Nueva tarea"
        placeholder="Nombre de la actividad"
        value={title}
        onChangeText={set}
      />
      {invalid && !!title.trim() && (
        <AppText tone="danger">Ya existe una tarea con ese nombre.</AppText>
      )}
      <AssigneeInput value={owner} change={choose} />
      <DayPicker optional label="Fecha objetivo" value={date} onChange={pick} />
      <Button
        label="Agregar tarea"
        disabled={invalid || pendingInvite(project, owner)}
        onPress={() => {
          if (
            commit((s) => {
              if (pendingInvite(s.projects[s.active]!, owner)) return s;
              const next = addTask(s, title, date);
              return next === s ? s : assignName(next, owner);
            })
          )
            close();
        }}
      />
      <Button
        variant="secondary"
        disabled={!!(title || owner || date)}
        label="Importar CSV"
        onPress={() => toggle(true)}
      />
    </Sheet>
  );
}
type Change = { before: Task; after: Task };
function dates({ before, after }: Change) {
  return (
    <AppText key={before.activityId ?? before.title}>
      {before.title} · {dateLabel(before.due)} → {dateLabel(after.due)}
    </AppText>
  );
}
function normalize(value: string) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
}
function ReviewSuccessors({ changes, close }: { changes: Change[]; close: () => void }) {
  const [query, set] = useState('');
  const term = normalize(query);
  const index = useMemo(
    () => changes.map(({ before: t }) => normalize([t.title, t.owner, frontOf(t)].join(' '))),
    [changes],
  );
  const matches = term ? changes.filter((_, i) => index[i]!.includes(term)) : changes;
  const page = usePage(matches, term, true);
  return (
    <Sheet title="Sucesoras" closeLabel="Volver" close={close} fullHeight>
      <Input
        label="Buscar sucesoras"
        placeholder="Actividad, responsable o frente"
        autoCorrect={false}
        autoCapitalize="none"
        onChangeText={set}
      />
      <View testID="successor-pages">{page.controls}</View>
      {!matches.length && <AppText>No hay coincidencias.</AppText>}
      {page.items.map((c) => (
        <View key={c.before.activityId ?? c.before.title}>
          {dates(c)}
          <AppText tone="muted">
            {[frontOf(c.before), c.before.owner].filter(Boolean).join(' · ')}
          </AppText>
        </View>
      ))}
    </Sheet>
  );
}
function Successors({ changes }: { changes: Change[] }) {
  const [open, show] = useState(false);
  if (!changes.length) return null;
  if (changes.length <= 3)
    return (
      <>
        <AppText variant="heading">También se reprograman</AppText>
        {changes.map(dates)}
      </>
    );
  const last = changes.reduce((a, b) => (b.after.due > a.after.due ? b : a));
  return (
    <>
      <AppText variant="heading" accessibilityLiveRegion="polite">
        {changes.length} sucesoras cambian de fecha
      </AppText>
      <AppText tone="muted">Última en terminar</AppText>
      {dates(last)}
      <Button variant="secondary" label="Revisar sucesoras" onPress={() => show(true)} />
      {open && <ReviewSuccessors changes={changes} close={() => show(false)} />}
    </>
  );
}

function DateImpact({
  task,
  proposal,
}: {
  task: Task;
  proposal?: ReturnType<typeof dateProposal>;
}) {
  return (
    <>
      {proposal?.changes && (
        <Successors changes={proposal.changes.filter((c) => c.before !== task)} />
      )}
      {proposal?.error && (
        <AppText accessibilityRole="alert" tone="danger">
          {proposal.error}
        </AppText>
      )}
    </>
  );
}
function FieldDate() {
  const { task, project, commit } = useWorkspace();
  const [draft, set] = useState<string>();
  const due = draft ?? task.due;
  const proposal = due !== task.due ? dateProposal(project.tasks, task, due) : undefined;
  const rows = proposal?.rows;
  return (
    <>
      <DayPicker optional label="Fecha objetivo" value={due} onChange={set} />
      {due !== task.due && (
        <>
          <AppText accessibilityLiveRegion="polite">
            {task.due ? dateLabel(task.due) : 'Sin fecha'} → {due ? dateLabel(due) : 'Sin fecha'}
          </AppText>
          <DateImpact task={task} proposal={proposal} />
          <Button
            label="Aplicar fecha"
            disabled={!rows}
            onPress={() => {
              if (
                rows &&
                commit((s) => (s.projects[s.active] === project ? update(s, { tasks: rows }) : s))
              )
                set(undefined);
            }}
          />
          <Button variant="quiet" label="Descartar fecha" onPress={() => set(undefined)} />
        </>
      )}
    </>
  );
}

function Forecast() {
  const { project, task } = useWorkspace();
  const [delay, choose] = useState('1 día');
  const [shown, show] = useState(false);
  if (!task.due || task.done) return null;
  return (
    <>
      <Button
        label={shown ? 'Cerrar simulación' : 'Dosp · Simular retraso'}
        variant="quiet"
        onPress={() => show(!shown)}
      />
      {shown && (
        <>
          <Choices options={['1 día', '3 días', '7 días']} value={delay} select={choose} />
          <AppText accessibilityLiveRegion="polite">{impact(project.tasks, task, delay)}</AppText>
        </>
      )}
    </>
  );
}
function Detail({ close }: { close: () => void }) {
  const { task, project, commit, state } = useWorkspace();
  const router = useRouter();
  const last = recentReports(project.reports, task)[0];
  return (
    <>
      <AppText tone={task.blocked ? 'danger' : 'primary'}>{status(task)}</AppText>
      {state.actor === undefined && !task.done && (
        <FieldDate key={(task.activityId ?? task.title) + task.due} />
      )}
      <PlanningInfo />
      <Forecast />
      <Discussion taskId={task.activityId} />
      {last && (
        <AppText>
          {dateLabel(last.date)} · {last.quantity} {last.unit} · {last.note}
        </AppText>
      )}
      {state.role === 'field' && (
        <Button
          label="Abrir en campo"
          onPress={() => {
            close();
            router.push('/campo');
          }}
        />
      )}
      {state.actor === undefined && (
        <>
          <Owner />
          <Button
            label={task.done ? 'Reabrir actividad' : 'Marcar como terminada'}
            disabled={task.blocked}
            variant="secondary"
            onPress={() => {
              commit((s) => changeTask(s, { done: !task.done }));
              close();
            }}
          />
          <Button
            label="Abrir en campo"
            onPress={() => {
              close();
              router.push('/campo');
            }}
          />
        </>
      )}
    </>
  );
}

function status(t: Task, day = today()) {
  if (t.done) return 'Terminada';
  if (t.blocked) return 'Bloqueada';
  if (!t.due) return 'Sin fecha';
  if (t.due === day) return 'Hoy';
  return t.due < day ? 'Vencida' : 'Próxima';
}
function needsReview(t: Task) {
  return riskLabels(t).length > 0;
}
const priority = ['Bloqueada', 'Vencida', 'Hoy', 'Próxima', 'Sin fecha', 'Terminada'];
function taskDescription(t: Task, agenda: boolean) {
  return [
    t.milestone ? 'Hito' : '',
    agenda ? '' : status(t),
    t.baseline && t.due > t.baseline ? 'Fuera de línea base' : '',
    t.due && dateLabel(t.due),
    t.owner,
  ]
    .filter(Boolean)
    .join(' · ');
}
function filteredRows(tasks: Task[], view: string, filter: typeof reset, day: string) {
  return tasks
    .map((t, i) => ({ t, i }))
    .filter(
      ({ t }) =>
        (view !== 'Revisión' || needsReview(t)) &&
        visible(t, filter) &&
        (filter.status === 'Todas' || status(t, day) === filter.status),
    );
}
const fronts = new Intl.Collator('es', { numeric: true });
function sortTasks(rows: ReturnType<typeof filteredRows>, view: string, day: string) {
  if (view === 'Semana') return rows;
  if (view === 'Frentes') return rows.sort((a, b) => fronts.compare(frontOf(a.t), frontOf(b.t)));
  return rows
    .map((row) => ({ ...row, rank: priority.indexOf(status(row.t, day)) }))
    .sort((a, b) => a.rank - b.rank || (a.t.due === b.t.due ? 0 : a.t.due < b.t.due ? -1 : 1));
}
function Summary({ p, toggle, closed }: { p: Phase; toggle: () => void; closed: boolean }) {
  const date = p.first ? dateLabel(p.first) + ' – ' + dateLabel(p.last) : 'Sin fecha';
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={p.path + ' · ' + date}
      accessibilityState={{ expanded: !closed }}
      onPress={toggle}
      style={({ pressed }) => ({
        marginLeft: Math.min(5, p.depth) * 12,
        backgroundColor: pressed || !p.depth ? colors.context : colors.canvas,
        padding: 12,
        borderBottomColor: colors.line,
        borderBottomWidth: 1,
        gap: 4,
      })}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
        }}
      >
        <AppText style={{ flexShrink: 1 }} variant="heading">
          {closed ? '▸ ' : '▾ '}
          {p.name}
        </AppText>
        <AppText variant="label" tone="muted">
          Cerradas {p.finished}/{p.total}
        </AppText>
      </View>
      <AppText tone="muted" variant="label">
        {date}
        {p.blocked ? ' · Bloqueos: ' + p.blocked : ''}
      </AppText>
    </Pressable>
  );
}
function Breakdown({
  items,
  open,
  children,
}: {
  items: ReturnType<typeof filteredRows>;
  open: () => void;
  children: ReactNode;
}) {
  const [fold, set] = useState(new Set<string>());
  const { project, commit } = useWorkspace();
  const rows = outline(
    items.map(({ t, i }) => ({ ...t, index: i })),
    start,
    fold,
  );
  const page = usePage(rows, project.name + '-outline');
  return (
    <Screen>
      <View style={{ gap: 10 }}>
        {children}
        {page.controls}
      </View>
      {!items.length && <AppText>No hay actividades con este filtro.</AppText>}
      <View>
        {page.items.map((r) => {
          if ('phase' in r)
            return (
              <Summary
                key={'phase:' + r.phase.path}
                p={r.phase}
                toggle={() => set(togglePhase(fold, r.phase.path))}
                closed={fold.has(r.phase.path)}
              />
            );
          const task = r.task;
          return (
            <View key={task.index} style={{ paddingLeft: Math.min(r.depth, 5) * 12 }}>
              <Row
                label={task.title}
                detail={taskDescription(task, false)}
                selected={task.index === project.selected}
                onPress={() => {
                  commit((s) => update(s, { selected: task.index }));
                  open();
                }}
              />
            </View>
          );
        })}
      </View>
    </Screen>
  );
}
function Activities({
  children,
  open,
  view,
  filter,
  rows,
}: {
  rows: ReturnType<typeof filteredRows>;
  children: ReactNode;
  open: () => void;
  view: string;
  filter: typeof reset;
}) {
  const { project, commit } = useWorkspace();
  const wide = useWideWorkspace();
  const week = useWeek();
  const timeline = view === 'Semana';
  const agenda = view !== 'Frentes';
  const page = usePage(rows, JSON.stringify([filter, view, project.name]), wide);
  if (!agenda)
    return (
      <Breakdown items={rows} open={open}>
        {children}
      </Breakdown>
    );
  const header = status;
  return (
    <Screen contentStyle={{ gap: 0 }} stickyHeaderIndices={timeline ? [1] : undefined}>
      <View style={{ gap: 10, paddingBottom: 8 }}>
        {children}
        {!rows.length && <AppText tone="muted">No hay actividades con este filtro.</AppText>}
        {page.controls}
      </View>
      {timeline && (
        <View>
          <WeekHeader week={week} />
        </View>
      )}
      <View>
        {page.items.map(({ t, i }, index) => {
          function choose() {
            commit((s) => (i === project.selected ? s : update(s, { selected: i })));
            open();
          }
          if (timeline)
            return (
              <WeekRow
                key={t.activityId ?? i}
                task={t}
                week={week}
                selected={i === project.selected}
                open={choose}
              />
            );
          const late = status(t) === 'Vencida';
          const detail =
            view === 'Revisión' ? riskLabels(t).join(' · ') : taskDescription(t, agenda);
          return (
            <View key={t.activityId ?? i}>
              {(!index || header(page.items[index - 1]!.t) !== header(t)) && (
                <AppText variant="label" tone="muted" style={{ marginTop: 16 }}>
                  {header(t)}
                </AppText>
              )}
              <Row
                key={i}
                icon={t.blocked ? 'alert-triangle' : agenda ? 'clock' : 'layers'}
                alert={!!late || t.blocked}
                selected={i === project.selected}
                label={t.title}
                detail={detail}
                onPress={choose}
              />
            </View>
          );
        })}
      </View>
    </Screen>
  );
}
function activeLabel(filter: typeof reset) {
  if (filter.owner || filter.front || filter.query) return 'Filtros activos';
  return filter.status === 'Todas' ? 'Filtrar' : filter.status;
}
function planView(mode: string, wide: boolean) {
  if (!mode || mode === 'Semana') return wide ? 'Semana' : 'Agenda';
  return mode;
}
export function ScheduleScreen() {
  const { project, task } = useWorkspace();
  const wide = useWideWorkspace();
  const [mode, set] = useState('');
  const view = planView(mode, wide);
  const [panel, show] = useState('');
  const [filter, select] = useState(reset);
  const day = today();
  const rows = useMemo(() => {
    const result = sortTasks(filteredRows(project.tasks, view, filter, day), view, day);
    return result;
  }, [project.tasks, view, filter, day]);
  function close() {
    show('');
  }
  return (
    <WorkspacePanes
      support={
        <View key={task.activityId ?? task.title} style={{ gap: 14 }}>
          <Mast title={task.title} subtitle="ACTIVIDAD" />
          <Detail close={close} />
        </View>
      }
    >
      <Activities rows={rows} view={view} filter={filter} open={() => show(wide ? '' : 'detail')}>
        <Mast
          destination
          title="Plan de obra"
          subtitle={project.name}
          action={<PlanActions show={show} />}
        />
        <Choices
          options={
            wide ? ['Semana', 'Agenda', 'Frentes', 'Revisión'] : ['Agenda', 'Frentes', 'Revisión']
          }
          value={view}
          select={set}
        />
        <PlanSearch filter={filter} select={select} total={rows.length} show={show} />
        {view === 'Revisión' && <ReviewOptions open={() => show(wide ? '' : 'detail')} />}
        {panel === 'filters' && <Filters filter={filter} select={select} close={close} />}
        {panel === 'new' && <NewTask close={close} />}
        {panel === 'detail' && (
          <Sheet title={task.title} close={close}>
            <Detail close={close} />
          </Sheet>
        )}
        {panel === 'team' && (
          <Sheet title="Ajustes de equipo" close={close}>
            <Team settings close={close} />
          </Sheet>
        )}
      </Activities>
    </WorkspacePanes>
  );
}

function PlanActions({ show }: { show: (v: string) => void }) {
  const { state } = useWorkspace();
  const wide = useWideWorkspace();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' }}>
      {wide && state.actor === undefined && (
        <Button variant="quiet" icon="plus" label="Crear tarea" onPress={() => show('new')} />
      )}
      <Button label="Equipo" variant="secondary" onPress={() => show('team')} />
    </View>
  );
}
function PlanSearch({
  filter,
  select,
  total,
  show,
}: {
  filter: typeof reset;
  select: (f: typeof reset) => void;
  total: number;
  show: (v: string) => void;
}) {
  const wide = useWideWorkspace();
  const { state } = useWorkspace();
  const count = total === 1 ? '1 actividad' : total + ' actividades';
  return (
    <View
      style={{
        flexDirection: 'row',
        gap: 12,
        alignItems: 'center',
        justifyContent: 'space-between',
      }}
    >
      {wide ? (
        <Input
          label={'Buscar en el plan · ' + count}
          value={filter.query}
          placeholder="Actividad, frente o responsable"
          onChangeText={(query) => select({ ...filter, query })}
        />
      ) : (
        <>
          <AppText variant="heading" style={{ flexShrink: 1 }}>
            {count}
          </AppText>
          {state.actor === undefined && (
            <Button variant="quiet" icon="plus" label="Crear tarea" onPress={() => show('new')} />
          )}
        </>
      )}
      <Button variant="quiet" label={activeLabel(filter)} onPress={() => show('filters')} />
    </View>
  );
}
