import { Discussion } from '@/shared/ui/discussion';
import { useState } from 'react';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { Mast, Choices, Row, dateLabel } from '@/shared/ui/section';
import { DayPicker, Sheet } from '@/shared/ui/picker';
import { usePage } from '@/shared/ui/pages';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { AppText } from '@/shared/ui/text';
import { Screen } from '@/shared/ui/screen';
import { today } from '@/shared/workspace/agent';
import { useWorkspace } from '@/shared/workspace/provider';
import {
  addTask,
  dateProposal,
  sameTask,
  changeTask,
  update,
  type Task,
} from '@/shared/workspace/model';
import { impact } from '@/shared/workspace/workday';
import { frontOf, visible } from '@/shared/workspace/planning';
import { Filters, PlanningInfo, reset } from './filters';
import { assignName, pendingInvite } from '@/shared/workspace/operations';
import { Owner, Team, AssigneeInput } from './team';
import { ImportSchedule } from './import';

function NewTask({ close }: { close: () => void }) {
  const { state, commit, project } = useWorkspace();
  const [title, set] = useState('');
  const [owner, choose] = useState('');
  const [date, pick] = useState('');
  const invalid = addTask(state, title, date) === state;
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
      <ImportSchedule />
    </Sheet>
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
      {proposal?.changes && proposal.changes.length > 1 && (
        <AppText variant="heading">También se reprograman</AppText>
      )}
      {proposal?.changes
        ?.filter((c) => c.before !== task)
        .map((c) => (
          <AppText key={c.before.activityId ?? c.before.title}>
            {c.before.title} · {dateLabel(c.before.due)} → {dateLabel(c.after.due)}
          </AppText>
        ))}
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
  const last = project.reports.find((r) => sameTask(r, task));
  return (
    <Sheet title={task.title} close={close}>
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
    </Sheet>
  );
}

function status(t: Task) {
  if (t.done) return 'Terminada';
  if (t.blocked) return 'Bloqueada';
  if (!t.due) return 'Sin fecha';
  if (t.due === today()) return 'Hoy';
  return t.due < today() ? 'Vencida' : 'Próxima';
}
function needsReview(t: Task) {
  return (
    !t.done && (t.blocked || !t.due || t.due < today() || !!(t.baseline && t.due > t.baseline))
  );
}
function group(t: Task) {
  return ['Bloqueada', 'Vencida', 'Hoy', 'Próxima', 'Sin fecha', 'Terminada'].indexOf(status(t));
}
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
function filteredRows(tasks: Task[], view: string, filter: typeof reset) {
  return tasks
    .map((t, i) => ({ t, i }))
    .filter(
      ({ t }) =>
        (view !== 'Revisión' || needsReview(t)) &&
        visible(t, filter) &&
        (filter.status === 'Todas' || status(t) === filter.status),
    );
}
function Activities({
  open,
  view,
  filter,
}: {
  open: () => void;
  view: string;
  filter: typeof reset;
}) {
  const { project, commit } = useWorkspace();
  const agenda = view !== 'Frentes';
  const rows = filteredRows(project.tasks, view, filter);
  if (agenda) rows.sort((a, b) => group(a.t) - group(b.t) || a.t.due.localeCompare(b.t.due));
  else rows.sort((a, b) => frontOf(a.t).localeCompare(frontOf(b.t), 'es', { numeric: true }));
  const page = usePage(rows, JSON.stringify([filter, view, project.name]));
  const header = agenda ? status : frontOf;
  return (
    <View>
      {!rows.length && <AppText tone="muted">No hay actividades con este filtro.</AppText>}
      {page.controls}
      {page.items.map(({ t, i }, index) => {
        const late = status(t) === 'Vencida';
        const detail = taskDescription(t, agenda);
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
              onPress={() => {
                commit((s) => update(s, { selected: i }));
                open();
              }}
            />
          </View>
        );
      })}
    </View>
  );
}
function activeLabel(filter: typeof reset) {
  if (filter.owner || filter.front || filter.query) return 'Filtros activos';
  return filter.status === 'Todas' ? 'Filtrar' : filter.status;
}
export function ScheduleScreen() {
  const { project, state } = useWorkspace();
  const [view, set] = useState('Agenda');
  const [panel, show] = useState('');
  const [filter, select] = useState(reset);
  const total = filteredRows(project.tasks, view, filter).length;
  function close() {
    show('');
  }
  return (
    <Screen>
      <Mast
        title="Plan de obra"
        subtitle={project.name}
        action={<Button label="Equipo" variant="secondary" onPress={() => show('team')} />}
      />
      <Choices options={['Agenda', 'Frentes', 'Revisión']} value={view} select={set} />
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <AppText variant="heading">{total === 1 ? '1 actividad' : total + ' actividades'}</AppText>
        <Button variant="quiet" label={activeLabel(filter)} onPress={() => show('filters')} />
      </View>
      {view === 'Revisión' && (
        <AppText tone="muted">
          Dosp · Bloqueos, vencimientos, fechas pendientes y retrasos frente a la línea base.
        </AppText>
      )}
      <Activities view={view} filter={filter} open={() => show('detail')} />
      {panel === 'filters' && <Filters filter={filter} select={select} close={close} />}
      {state.actor === undefined && (
        <Button variant="quiet" icon="plus" label="Crear tarea" onPress={() => show('new')} />
      )}
      {panel === 'new' && <NewTask close={close} />}
      {panel === 'detail' && <Detail close={close} />}
      {panel === 'team' && (
        <Sheet title="Ajustes de equipo" close={close}>
          <Team settings close={close} />
        </Sheet>
      )}
    </Screen>
  );
}
