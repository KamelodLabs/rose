import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  difference,
  progressFilters,
  includesProgress,
  type Focus,
} from '@rose/plan-review/progress';
import { useWorkspace } from '@/shared/workspace/provider';
import { today } from '@/shared/workspace/agent';
import { progressAt } from '@/shared/workspace/planning';
import { percentage } from '@/shared/workspace/ledger';
import { useTheme } from '@/shared/theme/theme-provider';
import { Sheet, DayPicker } from '@/shared/ui/picker';
import { Input } from '@/shared/ui/input';
import { Button } from '@/shared/ui/button';
import { AppText } from '@/shared/ui/text';
import { Stack } from '@/shared/ui/screen';
import { Row, dateLabel } from '@/shared/ui/section';
import { usePage } from '@/shared/ui/pages';

type Metric = ReturnType<typeof progressAt>[number];
function Result({ metric: m, close }: { metric: Metric; close: () => void }) {
  const { colors } = useTheme();
  const [expanded, set] = useState(m.rows.length === 1);
  const { openRecord } = useWorkspace();
  const router = useRouter();
  const page = usePage(m.rows, m.id);
  return (
    <Stack>
      <AppText variant="heading">
        {m.task.title} · {difference(m.delta)}
      </AppText>
      <AppText tone="muted">
        {m.front} · {m.task.owner || 'Sin asignar'}
        {m.task.blocked ? ' · Bloqueada' : ''}
      </AppText>
      <View style={{ height: 8, backgroundColor: colors.line, borderRadius: 4 }}>
        {m.actual !== null && (
          <View
            style={{
              height: 8,
              borderRadius: 4,
              backgroundColor: colors.chartPhysical,
              width: `${Math.min(m.actual, 100)}%`,
            }}
          />
        )}
        {m.planned !== null && (
          <View
            style={{
              height: 16,
              position: 'absolute',
              top: -4,
              width: 2,
              left: `${Math.min(m.planned, 100)}%`,
              backgroundColor: colors.ink,
            }}
          />
        )}
      </View>
      <AppText>
        Plan {percentage(m.planned)} · Aprobado {percentage(m.actual)}
      </AppText>
      {m.rows.length > 1 && (
        <Button
          variant="quiet"
          label={expanded ? 'Ocultar fuentes' : 'Ver fuentes · ' + m.rows.length}
          onPress={() => set(!expanded)}
        />
      )}
      {expanded && page.controls}
      {expanded &&
        page.items.map((r) => (
          <Row
            key={r.reportId ?? r.date}
            label={dateLabel(r.date) + ' · ' + r.quantity + ' ' + r.unit}
            detail={r.note}
            onPress={() => {
              close();
              openRecord(r.reportId ?? r.date);
              router.push('/drive');
            }}
          />
        ))}
    </Stack>
  );
}
function Board({ close }: { close: () => void }) {
  const { project } = useWorkspace();
  const [day, date] = useState(today);
  const [filter, set] = useState<Focus>('Todas');
  const [query, search] = useState('');
  const [choosing, choose] = useState(false);
  const metrics = useMemo(() => progressAt(project, day), [project, day]);
  const rows = metrics.filter((m) =>
    [m.front, m.task.title].join(' ').toLowerCase().includes(query.trim().toLowerCase()),
  );
  const page = usePage(
    rows.filter((m) => includesProgress(m, filter)),
    filter + day + query,
  );
  return (
    <Sheet fullHeight title="Avance de obra" close={close}>
      <DayPicker label="Corte de avance" value={day} onChange={date} />
      {day > today() && <AppText tone="danger">Elige hoy o una fecha anterior.</AppText>}
      <Input label="Frente o actividad" value={query} onChangeText={search} />
      <Button
        label={filter + ' · ' + rows.filter((m) => includesProgress(m, filter)).length}
        variant="secondary"
        onPress={() => choose(true)}
      />
      {choosing && (
        <Sheet title="Comparar" close={() => choose(false)}>
          {progressFilters.map((f) => (
            <Row
              key={f}
              label={f}
              detail={String(rows.filter((m) => includesProgress(m, f)).length)}
              onPress={() => {
                set(f);
                choose(false);
              }}
            />
          ))}
        </Sheet>
      )}
      <AppText tone="muted">
        Marca vertical de plan y barra de avance aprobado. Diferencia en puntos porcentuales (pp).
        Bloqueos y responsables actuales.
      </AppText>
      {day <= today() && (
        <>
          {page.controls}
          {!page.items.length && <AppText>Sin actividades con esos filtros.</AppText>}
          {page.items.map((m) => (
            <Result key={m.id + day} metric={m} close={close} />
          ))}
        </>
      )}
    </Sheet>
  );
}
export function ProgressBoard() {
  const [open, set] = useState(false);
  return (
    <>
      <Row
        label="Avance de obra"
        detail="Comparar plan y avance por frente"
        onPress={() => set(true)}
      />
      {open && <Board close={() => set(false)} />}
    </>
  );
}
