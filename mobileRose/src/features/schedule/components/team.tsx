import { useState } from 'react';
import { useRouter } from 'expo-router';
import { entries, propose } from '@/shared/workspace/agent';
import { selectProfile } from '@/shared/workspace/coordination';
import { assign } from '@/shared/workspace/operations';
import { changeTask } from '@/shared/workspace/model';
import { useWorkspace } from '@/shared/workspace/provider';
import { Row, Choices } from '@/shared/ui/section';
import { Sheet } from '@/shared/ui/picker';
import { Button } from '@/shared/ui/button';
import { AppText } from '@/shared/ui/text';

function roleCode(value: string) {
  if (value === 'Ejecución') return 'field';
  return value === 'Lectura' ? 'reader' : 'reviewer';
}
export function Team({ close, settings = false }: { close: () => void; settings?: boolean }) {
  const { project, task, commit, state, focus } = useWorkspace();
  const router = useRouter();
  const [role, set] = useState('Actual');
  const members = entries(project)
    .map((e, i) => ({ e, i }))
    .filter(({ e }) => e.kind === 'equipo' && e.status === 'done');
  function profile(name: string) {
    const member = project.members?.find((m) => m.name === name);
    if (role !== 'Actual') return role;
    if (member?.role === 'field') return 'Ejecución';
    return member?.role === 'reviewer' ? 'Revisión' : 'Lectura';
  }
  function choose(i: number) {
    if (settings) commit((s) => selectProfile(s, i, roleCode(profile(entries(project)[i]!.body))));
    else commit((s) => assign(s, i));
    close();
  }
  function invite() {
    focus(entries(project).length);
    commit((s) => propose(s, 'equipo', ''));
    close();
    router.push('/asistente');
  }
  if (state.actor !== undefined)
    return (
      <>
        <AppText>
          Perfil local de {profile(entries(project)[state.actor]!.body).toLowerCase()} ·{' '}
          {entries(project)[state.actor]?.body}
        </AppText>
        <Button
          label="Volver al perfil personal"
          onPress={() => {
            commit((s) => ({
              ...s,
              profiles: { ...s.profiles, [s.active]: '' },
              actor: undefined,
              role: undefined,
            }));
            close();
          }}
        />
      </>
    );
  return (
    <>
      {settings ? (
        <>
          <AppText tone="muted">
            Selecciona un perfil para probar sus permisos. Si eliges otro rol, se guardará en la
            obra compartida. No concede acceso remoto.
          </AppText>
          {members.length > 0 && (
            <Choices
              options={['Actual', 'Lectura', 'Revisión', 'Ejecución']}
              value={role}
              select={set}
            />
          )}
        </>
      ) : (
        <Row
          label="Sin asignar"
          selected={!task.owner}
          onPress={() => {
            commit((s) => changeTask(s, { owner: undefined }));
            close();
          }}
        />
      )}
      {members.map(({ e, i }) => (
        <Row
          key={i}
          label={e.body}
          detail={
            settings
              ? [profile(e.body), project.members?.find((m) => m.name === e.body)?.company]
                  .filter(Boolean)
                  .join(' · ')
              : undefined
          }
          selected={!settings && task.owner === e.body}
          onPress={() => choose(i)}
        />
      ))}
      <Button label="Preparar invitación en Dosp" icon="plus" variant="quiet" onPress={invite} />
    </>
  );
}
export function Owner() {
  const { task } = useWorkspace();
  const [open, set] = useState(false);
  return (
    <>
      <Row label="Responsable" detail={task.owner || 'Sin asignar'} onPress={() => set(true)} />
      {open && (
        <Sheet title="Asignar tarea" close={() => set(false)}>
          <Team close={() => set(false)} />
        </Sheet>
      )}
    </>
  );
}
