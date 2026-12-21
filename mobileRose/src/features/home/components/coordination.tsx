import { addressed } from '@/shared/workspace/mentions';
import { usePage } from '@/shared/ui/pages';
import { fieldCount, fieldRows, valued, percentage } from '@/shared/workspace/ledger';
import { fieldMember } from '@/shared/workspace/model';
import { useMemo, useState } from 'react';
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
function counts(rows: number, pending: number) {
  return (
    rows +
    (rows === 1 ? ' partida' : ' partidas') +
    ' · ' +
    pending +
    (pending === 1 ? ' pendiente' : ' pendientes')
  );
}
function Direct({ select }: { select: (id: string) => void }) {
  const { state, project } = useWorkspace();
  const person = state.actor === undefined ? undefined : project.history?.[state.actor]?.body;
  const messages = (project.threads ?? []).flatMap((t) => {
    if (!person || resolved(t)) return [];
    const event = addressed(t, project.members, person);
    return event ? [{ t, event }] : [];
  });
  const page = usePage(messages, project.name + person);
  if (!messages.length) return null;
  return (
    <Stack>
      <AppText variant="heading">Mis menciones · {messages.length}</AppText>
      {page.controls}
      {page.items.map(({ t, event }) => (
        <Row
          key={t.id}
          label={event.author + ' · ' + event.note}
          detail={project.tasks.find((a) => a.activityId === t.taskId)?.title}
          onPress={() => select(t.id)}
        />
      ))}
    </Stack>
  );
}
export function Coordination() {
  const { project } = useWorkspace();
  const [selected, select] = useState('');
  const items = useMemo(() => [...(project.threads ?? []), ...(project.claims ?? [])], [project]);
  const active = items.find((t) => t.id === selected);
  const pending = items.filter((t) => ('events' in t ? !resolved(t) : t.status === 'En revisión'));
  const [query, setQuery] = useState('');
  const count = useMemo(() => fieldCount(project), [project]);
  const visible = selected === 'list';
  const rows = useMemo(
    () =>
      visible
        ? fieldRows(project).filter(
            (row) => row.rate || row.approved !== '—' || row.pending !== '—',
          )
        : [],
    [project, visible],
  );
  const parts = usePage(
    rows.filter((r) => r.title.toLowerCase().includes(query.trim().toLowerCase())),
    query,
  );
  const inbox = usePage(items, project.name);
  if (!items.length && !count) return null;
  return (
    <>
      <Direct select={select} />
      <Row
        label="Coordinación y costos"
        detail={counts(count, pending.length)}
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
              {inbox.controls}
              {inbox.items.map((t) => (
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
              {rows.length > 0 && <AppText variant="heading">Partidas · MXN</AppText>}
              {rows.length > 24 && (
                <Input label="Buscar partida" value={query} onChangeText={setQuery} />
              )}
              {rows.length > 0 && !parts.items.length && (
                <AppText>Sin partidas con ese nombre.</AppText>
              )}
              {parts.controls}
              {parts.items.map(({ id, title, approved, pending: waiting, rate: r }) => {
                const summary = 'Campo aprobado · ' + approved + '\nPor validar · ' + waiting;
                if (!r)
                  return (
                    <Stack key={id}>
                      <AppText variant="heading">{title}</AppText>
                      <AppText>
                        {summary}
                        {'\n'}Sin precio
                      </AppText>
                    </Stack>
                  );
                const v = valued(project, r);
                return (
                  <Stack key={r.taskId}>
                    <AppText variant="heading">{title}</AppText>
                    <AppText variant="heading" tone="accent">
                      Por estimar {money(v.left)}
                    </AppText>
                    <AppText>{summary}</AppText>
                    <AppText>
                      En revisión {money(v.pending)}
                      {'\n'}Estimado aprobado {money(v.booked)}
                    </AppText>
                    <AppText variant="small" tone="muted">
                      Presupuesto · {r.quantity} {r.unit} × {money(r.price)} = {money(v.total)}
                      {'\n'}Original {money(v.base)} · Comprometido {money(v.committed)}
                      {'\n'}Físico {percentage(v.physical)} · Financiero {percentage(v.financial)}
                    </AppText>
                  </Stack>
                );
              })}
            </>
          )}
        </Sheet>
      )}
    </>
  );
}
