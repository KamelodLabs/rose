import { useState } from 'react';
import { useRouter } from 'expo-router';
import { entries, today } from '@/shared/workspace/agent';
import { assign } from '@/shared/workspace/operations';
import { useWorkspace } from '@/shared/workspace/provider';
import { update } from '@/shared/workspace/model';
import { Stack } from '@/shared/ui/screen';
import { Button } from '@/shared/ui/button';
import { AppText } from '@/shared/ui/text';

export function Team() {
  const { task, project, commit } = useWorkspace();
  const router = useRouter();
  const members = entries(project)
    .map((e, i) => ({ e, i }))
    .filter(({ e }) => e.kind === 'equipo' && e.status === 'done');
  return (
    <Stack>
      <AppText variant="heading">Responsable · {task.owner || 'Sin asignar'}</AppText>
      {members.map(({ e, i }) => (
        <Button
          key={i}
          label={'Asignar a ' + e.body}
          variant="secondary"
          onPress={() => commit((s) => assign(s, i))}
        />
      ))}
      <Button
        label="Gestionar invitaciones en Dosp"
        variant="quiet"
        onPress={() => router.push('/asistente')}
      />
    </Stack>
  );
}
export function ScheduleList() {
  const { project, commit } = useWorkspace();
  const [view, setView] = useState('Frentes');
  const list = project.tasks.map((task, id) => ({ task, id }));
  if (view === 'Agenda') list.sort((a, b) => (a.task.due || 'z').localeCompare(b.task.due || 'z'));
  const rows = view === 'Bloqueadas' ? list.filter(({ task }) => task.blocked) : list;
  return (
    <Stack>
      <Button
        label={'Vista: ' + view + ' · Cambiar'}
        variant="secondary"
        onPress={() =>
          setView(view === 'Frentes' ? 'Agenda' : view === 'Agenda' ? 'Bloqueadas' : 'Frentes')
        }
      />
      {!rows.length && <AppText tone="muted">No hay bloqueos activos.</AppText>}
      {rows.map(({ task, id }) =>
        id === project.selected ? null : (
          <Button
            key={id}
            variant="quiet"
            label={[
              task.due,
              task.title,
              task.owner,
              task.due && task.due < today() ? 'Plazo vencido' : '',
              task.blocked ? 'Bloqueada' : '',
            ]
              .filter(Boolean)
              .join(' · ')}
            onPress={() => commit((s) => update(s, { selected: id }))}
          />
        ),
      )}
    </Stack>
  );
}
