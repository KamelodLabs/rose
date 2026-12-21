import { useState } from 'react';
import { useRouter } from 'expo-router';
import { entries, propose } from '@/shared/workspace/agent';
import { endSession, personalProfile, selectProfile, team } from '@/shared/workspace/coordination';
import { Input } from '@/shared/ui/input';

import { assign, pendingInvite, matchingMember, assignName } from '@/shared/workspace/operations';
import { changeTask } from '@/shared/workspace/model';
import { useWorkspace } from '@/shared/workspace/provider';
import { Row, Choices } from '@/shared/ui/section';
import { Sheet } from '@/shared/ui/picker';
import { Button } from '@/shared/ui/button';
import { AppText } from '@/shared/ui/text';

export function AssigneeInput({
  value,
  change,
}: {
  value: string;
  change: (value: string) => void;
}) {
  const { project } = useWorkspace();
  const people = team(project) ?? [];
  const pending = pendingInvite(project, value);
  const match = matchingMember(people, value);
  const query = value.trim().toLocaleLowerCase('es');
  const choices = people.filter((m) => m.name.toLocaleLowerCase('es').includes(query)).slice(0, 4);
  return (
    <>
      <Input
        label="Responsable de actividad"
        placeholder="Nombre del responsable"
        value={value}
        onChangeText={change}
        maxLength={80}
      />
      {pending && (
        <AppText tone="danger">
          Hay una invitación pendiente. Revísala en Dosp antes de asignar.
        </AppText>
      )}
      {!!query && !match && !pending && (
        <AppText tone="muted">
          Se añadirá a {value.trim()} al equipo con rol de ejecución. No se enviará una invitación.
        </AppText>
      )}
      {match && <AppText tone="muted">En el equipo · {match.name}</AppText>}
      {!match &&
        !!query &&
        choices.map((m) => (
          <Row key={m.name} label={m.name} detail={m.company} onPress={() => change(m.name)} />
        ))}
    </>
  );
}
function AddOwner({ close }: { close: () => void }) {
  const { commit, project } = useWorkspace();
  const [name, set] = useState('');
  return (
    <>
      <AssigneeInput value={name} change={set} />
      <Button
        label="Asignar responsable"
        disabled={!name.trim() || pendingInvite(project, name)}
        onPress={() => {
          if (commit((s) => assignName(s, name))) close();
        }}
      />
    </>
  );
}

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
          {project.draftOwner === 'revoked'
            ? 'Cambió el equipo. Tus borradores siguen en el dispositivo. Vuelve a elegir un perfil para continuar.'
            : 'Perfil local de ' +
              profile(entries(project)[state.actor]!.body).toLowerCase() +
              ' · ' +
              entries(project)[state.actor]?.body}
        </AppText>
        <Button
          label={state.access === 'guest' ? 'Cerrar sesión' : 'Volver al perfil personal'}
          onPress={() => {
            commit(state.access === 'guest' ? endSession : personalProfile);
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
            Elige con qué perfil trabajar. Cambiar su rol modifica los permisos en la obra
            compartida. No concede acceso remoto.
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
      {!settings && <AddOwner close={close} />}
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
