import { useRouter } from 'expo-router';
import { useState, useMemo } from 'react';
import {
  emptyBudget,
  budgetSummary,
  budgetFilter,
  filters,
  matchesBudget,
  mxn,
  type BudgetFilter,
} from '@rose/plan-review/budget';
import { budgetItems } from '@/shared/workspace/ledger';
import { useWorkspace } from '@/shared/workspace/provider';
import { Sheet } from '@/shared/ui/picker';
import { AppText } from '@/shared/ui/text';
import { Row, dateLabel } from '@/shared/ui/section';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Stack } from '@/shared/ui/screen';
import { usePage } from '@/shared/ui/pages';

export function BudgetResult({ prompt }: { prompt: string }) {
  const { project } = useWorkspace();
  const all = useMemo(() => budgetItems(project), [project]);
  const [filter, choose] = useState<BudgetFilter>(budgetFilter(prompt));
  const [open, set] = useState(false);
  const [query, search] = useState('');
  const [selected, select] = useState<string>();
  const rows = all.filter(
    (r) => matchesBudget(r, filter) && r.title.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const page = usePage(rows, filter + query);
  const item = all.find((r) => r.id === selected);
  return (
    <Stack>
      <AppText variant="heading">Control de costos · {project.name}</AppText>
      <Button variant="secondary" label={'Partidas · ' + filter} onPress={() => set(true)} />
      <Input label="Buscar partida" value={query} onChangeText={search} />
      <AppText accessibilityLiveRegion="polite">
        {rows.length ? budgetSummary(rows) : emptyBudget(filter, query)}
      </AppText>
      {open && (
        <Sheet title="Filtrar partidas" close={() => set(false)}>
          {filters.map((f) => (
            <Row
              key={f}
              label={f}
              onPress={() => {
                choose(f);
                set(false);
              }}
            />
          ))}
        </Sheet>
      )}
      {page.controls}
      {page.items.map((r) => (
        <Row
          key={r.id}
          label={r.title}
          detail={r.value ? 'Presupuesto ' + mxn(r.value.total) : 'Sin precio'}
          onPress={() => select(r.id)}
        />
      ))}
      {item && (
        <Sheet title={item.title} close={() => select(undefined)}>
          <AppText>
            Campo aprobado · {item.approved}
            {'\n'}Por validar · {item.pending}
          </AppText>
          {item.rate && (
            <AppText>
              {item.rate.quantity} {item.rate.unit} × {mxn(item.rate.price)}
            </AppText>
          )}
          <AppText>{budgetSummary([item])}</AppText>
          <AppText tone="muted">
            Solo se valora el avance aprobado en la unidad presupuestada hasta la cantidad prevista,
            descontando estimaciones aprobadas y en revisión.
          </AppText>
          {item.rate?.entries?.map((e, i) => (
            <AppText key={i}>
              {dateLabel(e.date)} · {e.kind} · {mxn(e.amount)} · {e.reason}
            </AppText>
          ))}
          <BudgetSources id={item.id} close={() => select(undefined)} />
        </Sheet>
      )}
    </Stack>
  );
}

function BudgetSources({ id, close }: { id: string; close: () => void }) {
  const { project, openRecord } = useWorkspace();
  const router = useRouter();
  const rows = project.reports.filter(
    (r) => r.activityId === id && (!r.mode || r.mode === 'Avance'),
  );
  const page = usePage(rows, id);
  if (!rows.length) return <AppText>Sin avances registrados.</AppText>;
  return (
    <Stack>
      <AppText variant="heading">Avances de campo · {rows.length}</AppText>
      {page.controls}
      {page.items.map((r) => (
        <Row
          key={r.reportId ?? r.date}
          label={r.quantity + ' ' + r.unit + ' · ' + (r.reviews?.[0]?.status ?? 'Pendiente')}
          detail={[dateLabel(r.date), r.note].filter(Boolean).join(' · ')}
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
