import { useState } from 'react';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { Mast, Choices, Row, dateLabel } from '@/shared/ui/section';
import { DayPicker, Sheet } from '@/shared/ui/picker';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { AppText } from '@/shared/ui/text';
import { Screen } from '@/shared/ui/screen';
import { today } from '@/shared/workspace/agent';
import { useWorkspace } from '@/shared/workspace/provider';
import { addTask, changeTask, update } from '@/shared/workspace/model';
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
function Detail({ close }: { close: () => void }) {
  const { task, project, commit, state } = useWorkspace();
  const router = useRouter();
  const last = project.reports.find((r) => r.title === task.title);
  return (
    <Sheet title={task.title} close={close}>
      <AppText tone={task.blocked ? 'danger' : 'primary'}>
        {task.blocked ? 'Bloqueada' : 'En seguimiento'}
      </AppText>
      {last && (
        <AppText>
          {dateLabel(last.date)} · {last.quantity} {last.unit} · {last.note}
        </AppText>
      )}
      {state.actor === undefined && (
        <>
          <DayPicker
            optional
            label="Fecha objetivo"
            value={task.due}
            onChange={(due) => commit((s) => changeTask(s, { due }))}
          />
          <Owner />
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

function Activities({
  open,
  agenda,
  blocked,
}: {
  open: () => void;
  agenda: boolean;
  blocked: boolean;
}) {
  const { project, commit } = useWorkspace();
  const rows = project.tasks.map((t, i) => ({ t, i })).filter(({ t }) => !blocked || t.blocked);
  if (agenda) rows.sort((a, b) => (a.t.due || 'z').localeCompare(b.t.due || 'z'));
  return (
    <View>
      {!rows.length && <AppText tone="muted">No hay bloqueos activos.</AppText>}
      {rows.map(({ t, i }) => {
        const late = t.due && t.due < today();
        const detail = [
          t.blocked ? 'Bloqueada' : '',
          late ? 'Vencida' : '',
          dateLabel(t.due),
          t.owner,
        ]
          .filter(Boolean)
          .join(' · ');
        return (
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
        );
      })}
    </View>
  );
}
export function ScheduleScreen() {
  const { project, state } = useWorkspace();
  const [view, set] = useState('Frentes');
  const [panel, show] = useState('');
  const [blocked, filter] = useState(false);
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
      <Choices options={['Frentes', 'Agenda']} value={view} select={set} />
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
        <Button
          variant={blocked ? 'secondary' : 'quiet'}
          label={blocked ? 'Mostrar todas' : 'Solo bloqueadas'}
          onPress={() => filter(!blocked)}
        />
      </View>
      <Activities agenda={view === 'Agenda'} blocked={blocked} open={() => show('detail')} />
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
