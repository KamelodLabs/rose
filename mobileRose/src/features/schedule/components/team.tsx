import { Switch, View } from 'react-native';
import { useState } from 'react';
import { useRouter } from 'expo-router';
import { entries, propose } from '@/shared/workspace/agent';
import {
  type Member,
  endSession,
  personalProfile,
  selectProfile,
  team,
} from '@/shared/workspace/coordination';
import { Input } from '@/shared/ui/input';

import { assign, pendingInvite, matchingMember, assignName } from '@/shared/workspace/operations';
import { update, changeTask } from '@/shared/workspace/model';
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
  const [editing, edit] = useState('');
  const people = team(project) ?? [];
  const members = entries(project)
    .map((e, i) => ({ e, i }))
    .filter(
      ({ e }) =>
        e.kind === 'equipo' &&
        e.status === 'done' &&
        people.some((m) => m.name === e.body && !m.suspended),
    );
  function profile(name: string) {
    const member = project.members?.find((m) => m.name === name);

    if (member?.role === 'field') return 'Ejecución';
    return member?.role === 'reviewer' ? 'Revisión' : 'Lectura';
  }
  function choose(i: number) {
    commit((s) => assign(s, i));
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
  if (settings) {
    const person = people.find((m) => m.name === editing);
    if (person) return <PermissionSheet person={person} back={() => edit('')} close={close} />;
    return (
      <>
        <AppText tone="muted">
          Selecciona un integrante para consultar o cambiar sus permisos en esta obra.
        </AppText>
        {people.map((m) => (
          <Row
            key={m.id}
            label={m.name}
            detail={[m.suspended ? 'Acceso suspendido' : profile(m.name), m.company]
              .filter(Boolean)
              .join(' · ')}
            onPress={() => edit(m.name)}
          />
        ))}
        <Button label="Preparar invitación en Dosp" icon="plus" variant="quiet" onPress={invite} />
      </>
    );
  }
  return (
    <>
      <Row
        label="Sin asignar"
        selected={!task.owner}
        onPress={() => {
          commit((s) => changeTask(s, { owner: undefined }));
          close();
        }}
      />
      {members.map(({ e, i }) => (
        <Row key={i} label={e.body} selected={task.owner === e.body} onPress={() => choose(i)} />
      ))}
      <AddOwner close={close} />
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

const labels = { reader: 'Lectura', reviewer: 'Revisión', field: 'Ejecución' };
const effects = {
  reader: 'Puede consultar la obra sin registrar avances ni aprobar reportes.',
  reviewer: 'Puede revisar reportes y registrar decisiones.',
  field: 'Puede registrar avances, evidencias e incidencias.',
};
function PermissionSheet({
  person,
  back,
  close,
}: {
  person: Member;
  back: () => void;
  close: () => void;
}) {
  const { project, commit } = useWorkspace();
  const [initial] = useState(() => JSON.stringify(person));
  const [role, set] = useState(person.role);
  const [suspended, toggle] = useState(!!person.suspended);
  const [failed, warn] = useState(false);
  const stale = initial !== JSON.stringify(person);
  const changed = role !== person.role || suspended !== !!person.suspended;
  function view() {
    const i = entries(project).findIndex(
      (e) => e.kind === 'equipo' && e.status === 'done' && e.body === person.name,
    );
    if (commit((s) => selectProfile(s, i, person.role))) close();
    else warn(true);
  }
  function save() {
    const change = {
      at: new Date().toISOString(),
      from: { role: person.role, suspended: !!person.suspended },
      to: { role, suspended },
      device: 'mobile' as const,
    };
    if (
      commit((s) => {
        const list = team(s.projects[s.active]!) ?? [];
        const current = list.find((m) => m.id === person.id);
        if (JSON.stringify(current) !== initial) return s;
        return update(s, {
          members: list.map((m) =>
            m === current ? { ...m, role, suspended, changes: [change, ...(m.changes ?? [])] } : m,
          ),
        });
      })
    )
      back();
    else warn(true);
  }
  return (
    <>
      <AppText variant="title">{person.name}</AppText>
      <Choices
        options={Object.values(labels)}
        value={labels[role]}
        select={(v) => set(roleCode(v))}
      />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <AppText>Suspender invitación</AppText>
        <Switch
          accessibilityLabel="Suspender invitación"
          value={suspended}
          onValueChange={toggle}
        />
      </View>
      <AppText tone="muted">
        {suspended
          ? 'Al sincronizar se cerrará la sesión de invitado. Se conservan sus registros y asignaciones.'
          : effects[role]}
      </AppText>
      {(stale || failed) && (
        <AppText tone="danger">Revisa el guardado y vuelve a abrir los permisos.</AppText>
      )}
      {changed ? (
        <Button label="Guardar permisos" disabled={stale} onPress={save} />
      ) : (
        !person.suspended && (
          <Button label={'Ver como ' + person.name} disabled={stale} onPress={view} />
        )
      )}
      <Button label={changed ? 'Cancelar' : 'Volver al equipo'} variant="quiet" onPress={back} />
      {person.changes?.map((c) => (
        <AppText key={c.at} variant="small">
          {new Date(c.at).toLocaleString('es-MX')} ·{' '}
          {c.from.suspended ? 'Suspendido' : labels[c.from.role]} →{' '}
          {c.to.suspended ? 'Suspendido' : labels[c.to.role]} ·{' '}
          {c.device === 'web' ? 'Web' : 'Móvil'}
        </AppText>
      ))}
    </>
  );
}
