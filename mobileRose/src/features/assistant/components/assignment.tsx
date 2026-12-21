import { Item } from '@/shared/ui/control-item';
import { useState } from 'react';
import {
  agreementStatus,
  agreement,
  agreementKey,
  assignees,
  postponeDay,
} from '@rose/plan-review/agenda';
import { useWorkspace } from '@/shared/workspace/provider';
import { today, type Entry } from '@/shared/workspace/agent';
import { stage } from '@/shared/workspace/coordination';
import { update, type Workspace } from '@/shared/workspace/model';
import { zoneDay } from '@/shared/workspace/zones';
import { Button } from '@/shared/ui/button';
import { AppText } from '@/shared/ui/text';
import { Row, dateLabel } from '@/shared/ui/section';
import { Sheet } from '@/shared/ui/picker';

function change(state: Workspace, entry: Entry, edit: { owner: string } | { date: string }) {
  const project = state.projects[state.active]!;
  const history = project.history ?? [];
  if (
    state.actor !== undefined ||
    !history.includes(entry) ||
    entry.status !== 'confirmed' ||
    entry.suspended
  )
    return state;
  if ('date' in edit)
    return update(state, {
      history: history.map((e) => (e === entry ? { ...e, date: edit.date } : e)),
    });
  return delegate(state, entry, edit.owner);
}
function delegate(state: Workspace, entry: Entry, owner: string) {
  const project = state.projects[state.active]!;
  const id = project.tasks[entry.task]?.activityId;
  const pending = agreement(entry, id ?? '', owner, project.members ?? []);
  if (!pending || project.threads?.some((t) => t.id === pending.id)) return state;
  return update(state, { threads: [pending, ...(project.threads ?? [])] });
}
function Delegate({ entry }: { entry: Entry }) {
  const { project, commit } = useWorkspace();
  const [owner, pick] = useState('');
  const [visible, show] = useState(false);
  const [error, warn] = useState(false);
  const linked = project.threads?.find((t) => t.id === agreementKey(entry));
  const people = assignees(project.members);
  if (linked)
    return (
      <>
        <Row
          label={'Acuerdo · ' + linked.owner}
          detail={agreementStatus(stage(linked)) + ' · ' + dateLabel(linked.due ?? entry.date)}
          onPress={() => show(true)}
        />
        {visible && (
          <Sheet title="Acuerdo" close={() => show(false)}>
            <Item item={linked} />
          </Sheet>
        )}
      </>
    );
  if (!people.length || !project.tasks[entry.task]?.activityId) return null;
  return (
    <>
      <Button variant="secondary" label="Delegar" onPress={() => show(true)} />
      {visible && (
        <Sheet title="Delegar" closeLabel="Cancelar" close={() => show(false)}>
          <AppText variant="heading">{entry.body}</AppText>
          <AppText>
            El acuerdo vence el {dateLabel(entry.date)}. Cambiar el aviso después no modifica el
            acuerdo.
          </AppText>
          {people.map((m) => (
            <Row
              key={m.name}
              label={m.name}
              selected={owner === m.name}
              onPress={() => pick(m.name)}
            />
          ))}
          <Button
            label="Crear acuerdo"
            disabled={!owner}
            onPress={() => {
              if (commit((s) => change(s, entry, { owner }))) show(false);
              else warn(true);
            }}
          />
          {error && (
            <AppText tone="danger">
              No se confirmó el acuerdo. Revisa el aviso y los permisos.
            </AppText>
          )}
        </Sheet>
      )}
    </>
  );
}
export function Assignment({ entry }: { entry: Entry }) {
  const { state, commit } = useWorkspace();
  const date = postponeDay(entry.date, zoneDay(entry.timeZone, today()), entry.interval);
  if (state.actor !== undefined || entry.suspended) return null;
  return (
    <>
      {date !== entry.date && (
        <Button
          variant="secondary"
          label={(entry.interval ? 'Saltar al ' : 'Posponer al ') + dateLabel(date)}
          onPress={() => commit((s) => change(s, entry, { date }))}
        />
      )}
      <Delegate entry={entry} />
    </>
  );
}
