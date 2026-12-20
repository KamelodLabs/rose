import { useState } from 'react';
import { Keyboard } from 'react-native';
import { useRouter } from 'expo-router';
import { PageHeader } from '@/shared/ui/page-header';
import { AppText } from '@/shared/ui/text';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Card } from '@/shared/ui/card';
import { Badge } from '@/shared/ui/badge';
import { Screen, Stack } from '@/shared/ui/screen';
import { SectionTitle } from '@/shared/ui/section-title';
import { addTask, changeTask, update, type Task } from '@/shared/workspace/model';
import { useWorkspace } from '@/shared/workspace/provider';

function validDate(date: string) {
  if (!date) return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const d = new Date(date);
  return Number.isFinite(d.valueOf()) && d.toISOString().slice(0, 10) === date;
}

function taskLabels(task?: Task) {
  return task
    ? { initial: task.due, field: 'Reprogramar', button: 'Guardar fecha' }
    : { initial: '', field: 'Fecha objetivo', button: 'Agregar tarea' };
}

function TaskForm({ task }: { task?: Task }) {
  const { commit, state } = useWorkspace();
  const [title, setTitle] = useState('');
  const labels = taskLabels(task);
  const [due, setDue] = useState(labels.initial);
  const valid = validDate(due);
  const duplicate = !!title.trim() && addTask(state, title, due) === state;
  const disabled = task ? task.due === due : !title.trim() || duplicate;
  function submit() {
    Keyboard.dismiss();
    if (task) commit((s) => changeTask(s, { due }));
    else if (commit((s) => addTask(s, title, due))) {
      setTitle('');
      setDue('');
    }
  }
  return (
    <Stack>
      {!task && (
        <Input
          label="Nueva tarea"
          placeholder="Nombre de la actividad"
          value={title}
          onChangeText={setTitle}
        />
      )}
      {duplicate && <AppText tone="danger">Ya existe una tarea con ese nombre.</AppText>}
      <Input
        label={labels.field}
        placeholder="AAAA-MM-DD · opcional"
        value={due}
        maxLength={10}
        onChangeText={setDue}
      />
      {!valid && <AppText tone="danger">Usa una fecha válida en formato AAAA-MM-DD.</AppText>}
      <Button label={labels.button} disabled={!valid || disabled} onPress={submit} />
    </Stack>
  );
}

function ActiveTask() {
  const { task, project } = useWorkspace();
  const router = useRouter();
  const reports = project.reports.filter((r) => r.title === task.title);
  return (
    <Card tone="soft">
      <Stack>
        <Badge tone={task.blocked ? 'danger' : 'primary'}>
          {task.blocked ? 'Bloqueada' : 'Tarea activa'}
        </Badge>
        <AppText variant="title">{task.title}</AppText>
        <AppText>
          {task.due ? 'Objetivo: ' + task.due : 'Sin fecha objetivo'} · Reportes: {reports.length}
        </AppText>
        {reports[0] && (
          <AppText>
            Último avance: {reports[0].quantity} {reports[0].unit} · {reports[0].note}
          </AppText>
        )}
        <Button label="Abrir en campo" onPress={() => router.push('/campo')} />
        <TaskForm key={task.title} task={task} />
      </Stack>
    </Card>
  );
}

export function ScheduleScreen() {
  const { project, commit } = useWorkspace();
  return (
    <Screen>
      <PageHeader title="Plan de obra" meta={project.name} />
      <ActiveTask />
      <SectionTitle title="Cambiar de tarea" />
      {project.tasks.length === 1 && (
        <AppText tone="muted">Agrega otra tarea para cambiar el frente activo.</AppText>
      )}
      {project.tasks.map((item, i) =>
        i === project.selected ? null : (
          <Button
            key={item.title}
            label={[item.title, item.due, item.blocked ? 'Bloqueada' : '']
              .filter(Boolean)
              .join(' · ')}
            variant="secondary"
            onPress={() => commit((s) => update(s, { selected: i }))}
          />
        ),
      )}
      <TaskForm />
    </Screen>
  );
}
