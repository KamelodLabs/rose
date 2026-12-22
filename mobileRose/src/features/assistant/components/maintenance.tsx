import { useState } from 'react';
import { useRouter } from 'expo-router';
import {
  periodCount,
  authorize,
  checkMaintenance,
  maintenance,
  type ToolSession,
} from '@rose/plan-review';
import { booking } from '@/shared/workspace/planning';
import { useWorkspace } from '@/shared/workspace/provider';
import { update } from '@/shared/workspace/model';
import { Button } from '@/shared/ui/button';
import { AppText } from '@/shared/ui/text';
import { Row, dateLabel } from '@/shared/ui/section';
import { Sheet } from '@/shared/ui/picker';
import { Input } from '@/shared/ui/input';
import { usePage } from '@/shared/ui/pages';
type Period = NonNullable<ReturnType<typeof checkMaintenance>>[number];
function PeriodReview({ row, go }: { row: Period; go: (id: string) => void }) {
  const page = usePage(row.matches, String(row.line));
  return (
    <>
      <AppText variant="heading">
        {row.resource} · {row.detail}
      </AppText>
      <AppText tone="muted">
        Línea {row.line} · {dateLabel(row.from)} – {dateLabel(row.due)}
      </AppText>
      {page.controls}
      {page.items.map((t) => (
        <Row key={t.id} label={t.title} detail={dateLabel(t.date)} onPress={() => go(t.id)} />
      ))}
    </>
  );
}
export function Maintenance() {
  const { state, project, commit } = useWorkspace();
  const router = useRouter();
  const [open, set] = useState(false);
  const [draft, edit] = useState('');
  const [session, save] = useState<ToolSession>({ log: [] });
  if (state.actor !== undefined) return null;
  const { errors, periods } = maintenance(draft);
  function permit(source: string) {
    save(authorize(source, session, new Date().toLocaleTimeString('es')));
    edit('');
  }
  function go(id: string) {
    const selected = project.tasks.findIndex((t) => (t.activityId ?? t.title) === id);
    if (selected < 0) return;
    set(false);
    permit('');
    commit((s) => update(s, { selected }));
    router.push('/programa');
  }
  const rows = open ? checkMaintenance(session, () => project.tasks.map(booking)) : undefined;
  return (
    <>
      <Button variant="quiet" label="Herramientas" onPress={() => set(true)} />
      {open && (
        <Sheet
          fullHeight
          title="Mantenimiento de equipos"
          close={() => {
            if (rows) permit('');
            set(false);
          }}
        >
          <AppText variant="heading">{project.name}</AppText>
          <AppText>
            Conector MCP simulado en este dispositivo. Dosp cruza el calendario del proveedor con
            las reservas pendientes. No envía datos ni cambia el programa.
          </AppText>
          {rows ? (
            <>
              <AppText variant="heading">Lectura activa · {periodCount(rows.length)}</AppText>
              <Button variant="secondary" label="Retirar acceso" onPress={() => permit('')} />
              <AppText>
                Primera coincidencia laborable por actividad. Al cerrar se retira el acceso y se
                descartan los datos del proveedor.
              </AppText>
              {rows.map((row) => (
                <PeriodReview key={row.line} row={row} go={go} />
              ))}
            </>
          ) : (
            <>
              <Input
                label="Equipo, inicio y fin opcional · Una línea por periodo"
                multiline
                autoCorrect={false}
                maxLength={8000}
                placeholder="Grúa 1,2026-12-21,2026-12-24"
                value={draft}
                onChangeText={edit}
              />
              {!!draft && errors.length > 0 && <AppText tone="danger">{errors[0]}</AppText>}
              <AppText>
                Permite leer nombres, fechas, calendarios y equipos de esta obra hasta cerrar el
                panel.
              </AppText>
              <Button
                disabled={!!errors.length}
                label={'Autorizar y revisar · ' + periods.length}
                onPress={() => permit(draft)}
              />
            </>
          )}
          {session.log.length > 0 && <AppText tone="muted">Actividad de esta sesión</AppText>}
          {session.log.map((line, i) => (
            <AppText key={i} tone="muted">
              {line}
            </AppText>
          ))}
        </Sheet>
      )}
    </>
  );
}
