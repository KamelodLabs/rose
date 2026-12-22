import { StartInspection } from './start-inspection';
import { Item } from '@/shared/ui/control-item';
import { addressed } from '@/shared/workspace/mentions';
import { usePage } from '@/shared/ui/pages';
import { fieldCount, fieldRows, valued, percentage } from '@/shared/workspace/ledger';

import { useMemo, useState } from 'react';
import { Sheet } from '@/shared/ui/picker';
import { Stack } from '@/shared/ui/screen';
import { Button } from '@/shared/ui/button';
import { Row } from '@/shared/ui/section';
import { Input } from '@/shared/ui/input';
import { AppText } from '@/shared/ui/text';
import { useWorkspace } from '@/shared/workspace/provider';
import { stage, resolved } from '@/shared/workspace/coordination';
const money = (value: number) =>
  value.toLocaleString('es-MX', { style: 'currency', currency: 'MXN' });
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
  const available = useMemo(
    () => Boolean(items.length + count) || project.tasks.some((t) => t.activityId),
    [items, count, project],
  );
  if (!available) return null;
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
              <StartInspection open={select} />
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
