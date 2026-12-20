import { valued, percentage } from '@/shared/workspace/ledger';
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
  resolved,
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
function Item({ item }: { item: Claim | Thread }) {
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
            {item.kind} · {item.owner} · {stage(item)} · {item.due || 'Sin fecha'}
          </AppText>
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
            permitted(item, actor).map(action)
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
export function Coordination() {
  const { project } = useWorkspace();
  const [selected, select] = useState('');
  const items = [...(project.threads ?? []), ...(project.claims ?? [])];
  const active = items.find((t) => t.id === selected);
  const pending = items.filter((t) => ('events' in t ? !resolved(t) : t.status === 'En revisión'));
  if (!items.length && !project.rates?.length) return null;
  return (
    <>
      <Row
        label="Coordinación y costos"
        detail={'Pendientes: ' + pending.length}
        onPress={() => select('list')}
      />
      {selected !== '' && (
        <Sheet title={active ? 'Detalle' : 'Coordinación y costos'} close={() => select('')}>
          {active ? (
            <>
              <Button variant="quiet" label="Volver a la bandeja" onPress={() => select('list')} />
              <Item key={selected} item={active} />
            </>
          ) : (
            <>
              {items.map((t) => (
                <Row
                  key={t.id}
                  label={
                    project.tasks.find((a) => a.activityId === t.taskId)?.title ?? project.name
                  }
                  detail={
                    'events' in t
                      ? t.kind +
                        ' · ' +
                        stage(t) +
                        ' · ' +
                        t.owner +
                        ' · ' +
                        (t.due || 'Sin fecha') +
                        ' · ' +
                        t.events[0]?.note
                      : 'Estimación · ' + t.status + ' · ' + money(t.price * t.quantity)
                  }
                  onPress={() => select(t.id)}
                />
              ))}
              {project.rates?.map((r) => {
                const v = valued(project, r);
                return (
                  <AppText key={r.taskId}>
                    Presupuesto · {project.tasks.find((a) => a.activityId === r.taskId)?.title}
                    {'\n'}
                    {r.quantity} {r.unit} × {money(r.price)} = {money(r.quantity * r.price)}
                    {'\n'}Original {money(v.base)} · Comprometido {money(v.committed)}
                    {'\n'}Físico {percentage(v.physical)} · Financiero {percentage(v.financial)}
                  </AppText>
                );
              })}
            </>
          )}
        </Sheet>
      )}
    </>
  );
}
