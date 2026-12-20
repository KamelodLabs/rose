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
  const { task, project, commit, state } = useWorkspace();
  const router = useRouter();
  const members = entries(project)
    .map((e, i) => ({ e, i }))
    .filter(({ e }) => e.kind === 'equipo' && e.status === 'done');
  if (state.actor !== undefined)
    return (
      <Stack>
        <AppText>
          Simulación: {state.role === 'reviewer' ? 'Revisión' : 'Lectura'} ·{' '}
          {entries(project)[state.actor]?.body}
        </AppText>
        <Button
          label="Volver al perfil personal"
          onPress={() => commit((s) => ({ ...s, actor: undefined, role: undefined }))}
        />
      </Stack>
    );
  return (
    <Stack>
      <AppText variant="heading">Responsable · {task.owner || 'Sin asignar'}</AppText>
      {members.map(({ e, i }) => (
        <Stack key={i}>
          <Button
            label={'Asignar a ' + e.body}
            variant="secondary"
            onPress={() => commit((s) => assign(s, i))}
          />{' '}
          <Button
            variant="quiet"
            label={'Simular revisión · ' + e.body}
            onPress={() => commit((s) => ({ ...s, actor: i, role: 'reviewer' }))}
          />
          <Button
            variant="quiet"
            label={'Simular lectura · ' + e.body}
            onPress={() => commit((s) => ({ ...s, actor: i, role: 'reader' }))}
          />
        </Stack>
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
  const [agenda, setAgenda] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const list = project.tasks.map((task, id) => ({ task, id }));
  if (agenda) list.sort((a, b) => (a.task.due || 'z').localeCompare(b.task.due || 'z'));
  const rows = blocked ? list.filter(({ task }) => task.blocked) : list;
  return (
    <Stack>
      <Button
        label={agenda ? 'Vista: Agenda' : 'Vista: Frentes'}
        variant="secondary"
        onPress={() => setAgenda(!agenda)}
      />
      <Button
        label={blocked ? 'Mostrar todas' : 'Solo bloqueadas'}
        variant="quiet"
        onPress={() => setBlocked(!blocked)}
      />
      {!rows.length && <AppText tone="muted">No hay bloqueos activos.</AppText>}
      {rows.map(({ task, id }) =>
        id === project.selected ? (
          <AppText key={id} tone="accent">
            Activa · {task.title}
            {task.blocked ? ' · Bloqueada' : ''}
          </AppText>
        ) : (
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
