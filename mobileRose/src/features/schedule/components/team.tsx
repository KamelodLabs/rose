import { useState } from 'react';
import { useRouter } from 'expo-router';
import { entries, propose } from '@/shared/workspace/agent';
import { assign } from '@/shared/workspace/operations';
import { changeTask } from '@/shared/workspace/model';
import { useWorkspace } from '@/shared/workspace/provider';
import { Row, Choices } from '@/shared/ui/section';
import { Sheet } from '@/shared/ui/picker';
import { Button } from '@/shared/ui/button';
import { AppText } from '@/shared/ui/text';

export function Team({ close, settings = false }: { close: () => void; settings?: boolean }) {
  const { project, task, commit, state, focus } = useWorkspace();
  const router = useRouter();
  const [role, set] = useState('Lectura');
  const members = entries(project)
    .map((e, i) => ({ e, i }))
    .filter(({ e }) => e.kind === 'equipo' && e.status === 'done');
  function profile(name: string) {
    const member = project.members?.find((m) => m.name === name);
    if (!member) return role;
    return member.role === 'reader' ? 'Lectura' : 'Revisión';
  }
  function choose(i: number) {
    if (settings)
      commit((s) => ({
        ...s,
        actor: i,
        role:
          project.members?.find((m) => m.name === entries(project)[i]?.body)?.role ??
          (role === 'Lectura' ? 'reader' : 'reviewer'),
      }));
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
          Perfil local de {state.role === 'reader' ? 'lectura' : 'revisión'} ·{' '}
          {entries(project)[state.actor]?.body}
        </AppText>
        <Button
          label="Volver al perfil personal"
          onPress={() => {
            commit((s) => ({ ...s, actor: undefined, role: undefined }));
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
            Simula un perfil local para comprobar permisos. No concede acceso remoto.
          </AppText>
          {members.some(({ e }) => !project.members?.some((m) => m.name === e.body)) && (
            <Choices options={['Lectura', 'Revisión']} value={role} select={set} />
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
          detail={settings ? profile(e.body) : undefined}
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
