import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  resourceNames,
  calendarBookings,
  conflicts,
  resourceScan,
  resourceSummary,
} from '@rose/plan-review';
import { useWorkspace } from '@/shared/workspace/provider';
import { booking } from '@/shared/workspace/planning';
import { update, changeTask } from '@/shared/workspace/model';
import type { Entry } from '@/shared/workspace/agent';
import { Button } from './button';
import { Stack } from './screen';
import { Input } from './input';
import { AppText } from './text';
import { Row, dateLabel } from './section';
import { usePage } from './pages';

export function ResourceField() {
  const { task, commit, project, state } = useWorkspace();
  const names = task.plan?.resources?.join(', ') ?? '';
  const [draft, set] = useState<string>();
  if (task.milestone) return null;
  if (state.actor !== undefined) return names ? <AppText>{names}</AppText> : null;
  const value = draft ?? names;
  const resources = resourceNames(value);
  const hits = conflicts(
    { ...booking(task), resources },
    calendarBookings(project.tasks.map(booking)),
  );
  return (
    <Stack>
      <Input
        label="Equipos y cuadrillas"
        placeholder="Grúa 1, Cuadrilla B"
        maxLength={400}
        value={value}
        onChangeText={set}
      />
      {hits.slice(0, 4).map((h) => (
        <AppText tone="danger" key={h.other.id + h.resource}>
          {h.resource} · En uso en {h.other.title} el {dateLabel(h.date)}
        </AppText>
      ))}
      {value !== names && (
        <Button
          variant="secondary"
          label="Guardar recursos"
          onPress={() => {
            commit((s) => changeTask(s, { plan: { ...task.plan, resources } }));
            set(undefined);
          }}
        />
      )}
    </Stack>
  );
}
export function ResourceResult({ saved }: { saved?: Entry }) {
  const { project, commit } = useWorkspace();
  const router = useRouter();
  const rows = project.tasks.map(booking);
  const scan = resourceScan(rows, saved?.scope === 'task' ? rows[saved.task]?.id : undefined);
  const page = usePage(scan.issues, saved?.created ?? '');
  return (
    <Stack>
      <AppText variant="heading">{resourceSummary(scan)}</AppText>
      {saved?.body.startsWith('Al consultar') &&
        saved.body !== 'Al consultar · ' + resourceSummary(scan) && <AppText>{saved.body}</AppText>}
      <AppText tone="muted">
        Programa vigente · Primera coincidencia laborable por pareja de actividades pendientes.
      </AppText>
      {page.controls}
      {page.items.map(({ resource, date, task, other }) => (
        <Stack key={JSON.stringify([resource, task.id, other.id])}>
          <AppText variant="heading">
            {resource} · {dateLabel(date)}
          </AppText>
          {[task, other].map((t) => (
            <Row
              key={t.id}
              label={t.title}
              detail={dateLabel(t.from) + ' – ' + dateLabel(t.due)}
              onPress={() => {
                commit((s) => update(s, { selected: rows.findIndex((r) => r.id === t.id) }));
                router.push('/programa');
              }}
            />
          ))}
        </Stack>
      ))}
    </Stack>
  );
}
