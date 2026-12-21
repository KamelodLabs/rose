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
  dateAllowed,
  sameTask,
  changeTask,
  update,
  type Task,
} from '@/shared/workspace/model';
import { frontOf, visible } from '@/shared/workspace/planning';
import { Filters, PlanningInfo, reset } from './filters';
import { Owner, Team } from './team';
import { ImportSchedule } from './import';

function NewTask({ close }: { close: () => void }) {
  const { state, commit } = useWorkspace();
  const [title, set] = useState('');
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
      <DayPicker optional label="Fecha objetivo" value={date} onChange={pick} />
      <Button
        label="Agregar tarea"
        disabled={invalid}
        onPress={() => {
          if (commit((s) => addTask(s, title, date))) close();
        }}
      />
      <ImportSchedule />
    </Sheet>
  );
}
function FieldDate() {
  const { task, project, commit } = useWorkspace();
  const [draft, set] = useState<string>();
  const due = draft ?? task.due;
  const valid = dateAllowed(project.tasks, project.selected, due);
  const linked = project.tasks.filter((t) => task.activityId && t.after?.includes(task.activityId));
  return (
    <>
      <DayPicker optional label="Fecha objetivo" value={due} onChange={set} />
      {due !== task.due && (
        <>
          <AppText accessibilityLiveRegion="polite">
            {task.due ? dateLabel(task.due) : 'Sin fecha'} → {due ? dateLabel(due) : 'Sin fecha'}
          </AppText>
          {!!linked.length && (
            <AppText tone="muted">
              Dependen de esta actividad: {linked.map((t) => t.title).join(', ')}
            </AppText>
          )}
          {!valid && (
            <AppText accessibilityRole="alert" tone="danger">
              Elige un día laborable que respete las dependencias y esperas.
            </AppText>
          )}
          <Button
            label="Aplicar fecha"
            disabled={!valid}
            onPress={() => {
              if (commit((s) => changeTask(s, { due }))) set(undefined);
            }}
          />
          <Button variant="quiet" label="Descartar fecha" onPress={() => set(undefined)} />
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
      <PlanningInfo />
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
          <FieldDate key={task.activityId ?? task.title} />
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
function group(t: Task) {
  return ['Bloqueada', 'Vencida', 'Hoy', 'Próxima', 'Sin fecha', 'Terminada'].indexOf(status(t));
}
function Activities({
  open,
  agenda,
  filter,
}: {
  open: () => void;
  agenda: boolean;
  filter: typeof reset;
}) {
  const { project, commit } = useWorkspace();
  const rows = project.tasks
    .map((t, i) => ({ t, i }))
    .filter(
      ({ t }) => visible(t, filter) && (filter.status === 'Todas' || status(t) === filter.status),
    );
  if (agenda) rows.sort((a, b) => group(a.t) - group(b.t) || a.t.due.localeCompare(b.t.due));
  else rows.sort((a, b) => frontOf(a.t).localeCompare(frontOf(b.t), 'es', { numeric: true }));
  const page = usePage(rows, JSON.stringify([filter, agenda, project.name]));
  const header = agenda ? status : frontOf;
  return (
    <View>
      {!rows.length && <AppText tone="muted">No hay actividades con este filtro.</AppText>}
      {page.controls}
      {page.items.map(({ t, i }, index) => {
        const late = status(t) === 'Vencida';
        const detail = [
          t.milestone ? 'Hito' : '',
          agenda ? '' : status(t),
          t.due && dateLabel(t.due),
          t.owner,
        ]
          .filter(Boolean)
          .join(' · ');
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
      <Choices options={['Agenda', 'Frentes']} value={view} select={set} />
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <AppText variant="heading">
          {project.tasks.length === 1 ? '1 actividad' : project.tasks.length + ' actividades'}
        </AppText>
        <Button variant="quiet" label={activeLabel(filter)} onPress={() => show('filters')} />
      </View>
      <Activities agenda={view === 'Agenda'} filter={filter} open={() => show('detail')} />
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
