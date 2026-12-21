import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { findings, stale, controls, auditLabels, explanation, successors } from '@rose/plan-review';
import { Button } from '@/shared/ui/button';
import { AppText } from '@/shared/ui/text';
import { Stack } from '@/shared/ui/screen';
import { Row } from '@/shared/ui/section';
import { usePage } from '@/shared/ui/pages';
import { useWorkspace } from '@/shared/workspace/provider';
import { mobilePlan, saveAudit } from '@/shared/workspace/program-review';
import { update } from '@/shared/workspace/model';
import type { Entry } from '@/shared/workspace/agent';

export function AuditReply({ entry }: { entry: Entry }) {
  const { project, commit } = useWorkspace();
  const router = useRouter();
  const plan = useMemo(() => mobilePlan(project.tasks), [project.tasks]);
  const a = entry.audit!;
  const rows = findings(plan, a);
  const page = usePage(rows, entry.created);
  return (
    <Stack>
      <AppText tone="muted">
        {project.name} · {auditLabels[entry.status]}
      </AppText>
      <AppText variant="heading">Riesgos del programa</AppText>
      {a.device === 'web' && entry.status === 'confirmed' && (
        <AppText>En la web. Pausa y reanuda para continuar aquí.</AppText>
      )}
      <AppText>
        Bloqueos y vencimientos
        {a.focus === 'all' ? ' · Desvíos de línea base · Fechas y responsables faltantes' : ''}
      </AppText>
      <AppText tone="muted">{explanation(a, entry.status)}</AppText>
      {stale(plan, a) ? (
        <AppText tone="danger">Cambió el programa o el día de corte. Vuelve a revisar.</AppText>
      ) : (
        <AppText accessibilityLiveRegion="polite">
          {a.counts.length} de {plan.rows.length} revisadas · {rows.length} con riesgo
        </AppText>
      )}
      {controls(plan, a, entry.status, 'mobile').map(({ label, change }, i) => (
        <Button
          key={label}
          label={label}
          variant={i || entry.status === 'done' ? 'secondary' : 'primary'}
          onPress={() => commit((s) => saveAudit(s, entry, change()))}
        />
      ))}
      {page.controls}
      {page.items.map(({ row, index, count, detail }) => (
        <Row
          key={row.id}
          label={row.title}
          detail={detail + ' · ' + successors(count)}
          onPress={() => {
            commit((s) => update(s, { selected: index }));
            router.push('/programa');
          }}
        />
      ))}
    </Stack>
  );
}
