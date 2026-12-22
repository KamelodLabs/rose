import { inspectionLabel } from '@rose/plan-review/inspection';
import { Inspection } from './inspection';
import { fieldMember } from '@/shared/workspace/model';
import { useState } from 'react';
import { Sheet } from '@/shared/ui/picker';
import { Stack } from '@/shared/ui/screen';
import { Button } from '@/shared/ui/button';
import { Row, dateLabel } from '@/shared/ui/section';
import { Input } from '@/shared/ui/input';
import { AppText } from '@/shared/ui/text';
import { useWorkspace } from '@/shared/workspace/provider';
import {
  permitted,
  stage,
  canReview,
  supported,
  respondToItem,
  type Claim,
  type Thread,
} from '@/shared/workspace/coordination';
const money = (value: number) =>
  value.toLocaleString('es-MX', { style: 'currency', currency: 'MXN' });
function actionable(item: Claim | Thread) {
  return !('status' in item) || item.status === 'En revisión';
}
function useActions(item: Claim | Thread) {
  const { state } = useWorkspace();
  const actor = fieldMember(state);
  const canAct =
    state.actor === undefined ||
    canReview(state) ||
    !!(actor && 'events' in item && permitted(item, actor).length);
  return { actor, canAct };
}
function Mention({ note, set }: { note: string; set: (text: string) => void }) {
  const { project } = useWorkspace();
  const [open, show] = useState(false);
  const members = project.members?.filter((m) => !m.suspended);
  if (!members?.length) return null;
  return (
    <>
      <Button label="Mencionar" variant="quiet" onPress={() => show(true)} />
      {open && (
        <Sheet title="Mencionar" close={() => show(false)}>
          {members.map((m) => (
            <Row
              key={m.name}
              label={m.name}
              detail={m.company}
              onPress={() => {
                set((note.trimEnd() + ' @' + m.name + ' ').trimStart());
                show(false);
              }}
            />
          ))}
        </Sheet>
      )}
    </>
  );
}
export function Item({ item }: { item: Claim | Thread }) {
  const { commit, project } = useWorkspace();
  const { actor, canAct } = useActions(item);
  const [note, set] = useState('');
  const task = project.tasks.find((t) => t.activityId === item.taskId);
  function action(label: Parameters<typeof respondToItem>[2]) {
    return (
      <Button
        key={label}
        label={label}
        variant={label === 'Comentar' ? 'primary' : 'secondary'}
        disabled={!note.trim()}
        onPress={() => {
          if (commit((s) => respondToItem(s, item.id, label, note))) set('');
        }}
      />
    );
  }
  return (
    <Stack>
      <AppText variant="heading">{task?.title}</AppText>
      {'events' in item ? (
        <>
          <AppText>
            {item.kind} · {item.owner} · {inspectionLabel(item.kind, stage(item))} ·{' '}
            {item.due ? dateLabel(item.due) : 'Sin fecha'}
          </AppText>
          <Inspection thread={item} />
          {item.events.map((e, i) => (
            <AppText key={i}>
              {e.author} · {dateLabel(e.date)} · {e.action}
              {'\n'}
              {e.note}
            </AppText>
          ))}
        </>
      ) : (
        <>
          <AppText>
            Estimación · {item.status} · {dateLabel(item.date)}
          </AppText>
          <AppText>
            {item.quantity} {item.unit} × {money(item.price)} = {money(item.quantity * item.price)}
          </AppText>
          {item.decision && (
            <AppText>
              {item.decision.author} · {item.decision.note}
            </AppText>
          )}
        </>
      )}
      {canAct && actionable(item) && (
        <>
          <Input label="Comentario o motivo" value={note} onChangeText={set} multiline />
          {'events' in item ? (
            <>
              <Mention note={note} set={set} />
              {permitted(item, actor).map(action)}
            </>
          ) : (
            <>
              {supported(project, item) ? (
                action('Aprobada')
              ) : (
                <AppText tone="muted">Falta avance aprobado para cubrir la estimación.</AppText>
              )}
              {action('Devuelta')}
            </>
          )}
        </>
      )}
    </Stack>
  );
}
