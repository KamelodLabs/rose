import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ready,
  actions,
  flagged,
  record,
  rules,
  statusText,
  type Monitor,
} from '@/shared/workspace/monitor';
import { today, type Entry } from '@/shared/workspace/agent';
import { update, type Project } from '@/shared/workspace/model';
import { useWorkspace } from '@/shared/workspace/provider';
import { Button } from '@/shared/ui/button';
import { AppText } from '@/shared/ui/text';
import { Stack } from '@/shared/ui/screen';
import { Choices, Row, dateLabel } from '@/shared/ui/section';
import { usePage } from '@/shared/ui/pages';
function duplicate(p: Project, t: Entry) {
  return p.history?.some(
    (o) =>
      o.created !== t.created &&
      o.status === 'confirmed' &&
      o.monitor?.rule === t.monitor?.rule &&
      o.scope === t.scope &&
      (o.scope === 'project' || o.task === t.task),
  );
}
export function MonitorReply({ entry: t }: { entry: Entry }) {
  const { project: p, commit } = useWorkspace();
  const router = useRouter();
  const [expand, show] = useState(false);
  const m = t.monitor!;
  const day = today();
  const rows = p.tasks
    .map((a, index) => ({ a, index }))
    .filter(
      ({ a, index }) => (t.scope === 'project' || t.task === index) && flagged(a, m.rule, day),
    );
  const page = usePage(rows, t.created + m.rule);
  const conflict = duplicate(p, t) && t.status !== 'confirmed';
  function change(monitor: Monitor, status = t.status) {
    commit((s) => {
      const project = s.projects[s.active]!;
      const history = project.history?.map((o) =>
        o.created === t.created && o.monitor ? { ...o, monitor, body: monitor.rule, status } : o,
      );
      return update(s, { history });
    });
  }
  return (
    <Stack>
      <AppText tone="muted">{statusText[t.status]}</AppText>
      <AppText variant="heading">{t.scope === 'project' ? p.name : p.tasks[t.task]!.title}</AppText>
      {t.status === 'review' ? (
        <Choices
          options={[...rules]}
          value={m.rule}
          select={(rule) => change({ ...m, rule: rule as Monitor['rule'] })}
        />
      ) : (
        <AppText>{m.rule}</AppText>
      )}
      {m.rule === 'Elige una condición' && (
        <AppText>Elige una condición del programa para continuar.</AppText>
      )}
      <AppText tone="muted">
        Dosp consulta el programa al abrir la obra y con cada cambio. Solo muestra avisos dentro de
        Duspine. No modifica actividades.
      </AppText>
      {ready(m, t.status) && (
        <>
          <AppText variant="heading">{rows.length} por atender</AppText>
          {page.controls}
          {page.items.map(({ a, index }) => (
            <Row
              key={index}
              label={a.title}
              detail={
                (a.owner || 'Sin responsable') + ' · ' + (a.due ? dateLabel(a.due) : 'Sin fecha')
              }
              onPress={() => {
                commit((s) => update(s, { selected: index }));
                router.push('/programa');
              }}
            />
          ))}
        </>
      )}
      {conflict && (
        <AppText tone="danger">Ya hay un seguimiento activo con este alcance y condición.</AppText>
      )}
      {actions(t.status).map(({ value, label }, i) => (
        <Button
          key={value}
          label={label}
          disabled={value === 'confirmed' && (conflict || m.rule === 'Elige una condición')}
          variant={i ? 'secondary' : 'primary'}
          onPress={() => change(record(m, value, rows.length, 'mobile'), value)}
        />
      ))}
      {!!m.log.length && (
        <Row label={'Historial de seguimiento · ' + m.log.length} onPress={() => show(!expand)} />
      )}
      {expand &&
        m.log.map((e) => (
          <AppText key={e.at}>
            {dateLabel(e.at)} · {e.device === 'web' ? 'Web' : 'Móvil'} · {statusText[e.status]} ·{' '}
            {e.count} pendientes
          </AppText>
        ))}
    </Stack>
  );
}
