import { ReportPhotos } from '@/shared/ui/report-photos';
import { usePage } from '@/shared/ui/pages';
import { useState } from 'react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Stack } from '@/shared/ui/screen';
import { AppText } from '@/shared/ui/text';
import { DayPicker } from '@/shared/ui/picker';
import { Choices, Row, dateLabel } from '@/shared/ui/section';
import { useWorkspace } from '@/shared/workspace/provider';
import {
  issueStatus,
  proofOptions,
  advance,
  period,
  correctPeriod,
  revisable,
  reviewPeriod,
  profile,
  steps,
  impact,
  type Digest,
} from '@/shared/workspace/workday';
import {
  applyPatch,
  sameTask,
  type Report,
  type Workspace,
  type Project,
} from '@/shared/workspace/model';
import { today, nextDate } from '@/shared/workspace/agent';

function change(s: Workspace, next: Project) {
  if (s.projects[s.active] === next) return s;
  return applyPatch(s, { reports: next.reports, tasks: next.tasks, digests: next.digests });
}
const labels = {
  Revisar: 'Revisar y asignar',
  Atender: 'Enviar a verificación',
  Verificar: 'Verificar solución',
  Cerrar: 'Cerrar incidencia',
  Reabrir: 'Reabrir incidencia',
};
function Proof({
  report,
  source,
  select,
}: {
  report: Report;
  source?: string;
  select?: (id: string) => void;
}) {
  const { project, openRecord } = useWorkspace();
  const rows = proofOptions(project, report);
  const page = usePage(rows, report.reportId ?? report.date);
  const row = rows.find((r) => (r.reportId ?? r.date) === source);
  if (!select && !row) return <AppText>Evidencia no disponible</AppText>;
  if (!rows.length)
    return <AppText>Registra una foto o PDF de esta actividad en Campo para vincularlo.</AppText>;
  return (
    <Stack>
      <AppText variant="heading">Evidencia de la solución</AppText>
      {row ? (
        <>
          <ReportPhotos report={row} />
          <Row
            label={select ? 'Quitar vínculo' : 'Ver evidencia'}
            detail={dateLabel(row.date) + ' · ' + (row.note || row.files[0]?.name)}
            onPress={() => (select ? select('') : openRecord(row.reportId ?? row.date))}
          />
        </>
      ) : (
        <>
          {page.controls}
          {page.items.map((r) => (
            <Row
              key={r.reportId ?? r.date}
              label={'Vincular · ' + (r.note || r.files[0]?.name)}
              detail={dateLabel(r.date) + ' · ' + r.authorName}
              onPress={() => select?.(r.reportId ?? r.date)}
            />
          ))}
        </>
      )}
    </Stack>
  );
}
export function Incident({ report }: { report: Report }) {
  const { project, state, commit } = useWorkspace();
  const task = project.tasks.find((t) => sameTask(report, t));
  const [step] = steps(report, profile(state));
  const [reason, set] = useState('');
  const [owner, assign] = useState(() => task?.owner || report.authorName || '');
  const [priority, pick] = useState('Alta');
  const [due, schedule] = useState(() => task?.due || nextDate(today(), 1));
  const [delay, select] = useState('1');
  const [proof, link] = useState('');
  const id = report.reportId ?? report.date;
  function act() {
    if (!step) return;
    const details =
      step === 'Revisar'
        ? { owner: owner.trim(), due, priority: priority as 'Alta' | 'Media' | 'Baja' }
        : {};
    if (
      commit((s) =>
        change(
          s,
          advance(s.projects[s.active]!, id, step, {
            ...profile(s),
            ...details,
            evidenceId: step === 'Atender' && proof ? proof : undefined,
            reason: reason.trim(),
          }),
        ),
      )
    ) {
      set('');
      link('');
    }
  }
  return (
    <Stack>
      <Timeline report={report} />
      {step === 'Revisar' && (
        <>
          <Input label="Responsable" value={owner} onChangeText={assign} />
          <AppText>Prioridad</AppText>
          <Choices options={['Alta', 'Media', 'Baja']} value={priority} select={pick} />
          <DayPicker label="Vencimiento" value={due} onChange={schedule} />
        </>
      )}
      {step === 'Atender' && <Proof report={report} source={proof} select={link} />}
      {step && (
        <>
          <Input label="Motivo o acción" value={reason} onChangeText={set} multiline />
          <Button
            disabled={!reason.trim() || (step === 'Revisar' && !owner.trim())}
            label={labels[step]}
            onPress={act}
          />
        </>
      )}
      {task && (
        <>
          <AppText variant="heading">Dosp · Simular retraso</AppText>
          <Choices options={['1', '3', '7']} value={delay} select={select} />
          <AppText>{impact(project.tasks, task, delay + ' días')}</AppText>
        </>
      )}
    </Stack>
  );
}
function Timeline({ report }: { report: Report }) {
  return (
    <Stack>
      <AppText variant="heading">
        Incidencia · {issueStatus(report.issue?.events.at(-1)?.step)}
      </AppText>
      {report.issue?.events.map((e, i) => (
        <Stack key={i}>
          <AppText tone="muted">
            {dateLabel(e.date)} · {e.author} · {issueStatus(e.step)}
          </AppText>
          <AppText>{e.reason}</AppText>
          {e.evidenceId && <Proof report={report} source={e.evidenceId} />}
          {e.owner && (
            <AppText>
              {e.owner} · Prioridad {e.priority} · {e.due && dateLabel(e.due + 'T12:00:00')}
            </AppText>
          )}
        </Stack>
      ))}
    </Stack>
  );
}
function Correction({ digest }: { digest: Digest }) {
  const { project, state, commit } = useWorkspace();
  const [note, set] = useState('');
  if (
    (state.actor !== undefined && profile(state).role !== 'reviewer') ||
    !revisable(project, digest)
  )
    return null;
  return (
    <Stack>
      <Input label="¿Cómo se atendió la devolución?" multiline value={note} onChangeText={set} />
      <AppText tone="muted">
        Se incluirán los registros actuales del período. La versión devuelta se conservará.
      </AppText>
      <Button
        disabled={!note.trim()}
        label="Crear versión corregida"
        onPress={() =>
          commit((s) =>
            change(
              s,
              correctPeriod(s.projects[s.active]!, digest.id, { ...profile(s), reason: note }),
            ),
          )
        }
      />
    </Stack>
  );
}
function Version({ digest }: { digest: Digest }) {
  const { state, commit, openRecord } = useWorkspace();
  const [expanded, toggle] = useState(false);
  const [reason, set] = useState('');
  function decide(status: 'Aprobado' | 'Devuelto') {
    commit((s) =>
      change(
        s,
        reviewPeriod(s.projects[s.active]!, digest.id, status, {
          ...profile(s),
          reason: reason.trim(),
        }),
      ),
    );
  }
  return (
    <Stack>
      <Row
        label={'Informe · v' + digest.version + ' · ' + (digest.decision?.status ?? 'En revisión')}
        detail={
          digest.from === digest.to
            ? dateLabel(digest.from)
            : dateLabel(digest.from) + ' – ' + dateLabel(digest.to)
        }
        onPress={() => toggle(!expanded)}
      />
      {expanded && (
        <>
          {digest.correction && (
            <AppText>
              Corrección de v{digest.correction.version} · {digest.correction.author}
              {'\n'}
              {digest.correction.note}
            </AppText>
          )}
          {digest.lines.map((l) => (
            <Row
              key={l.source}
              label={l.title + ' · ' + dateLabel(l.date)}
              detail={l.text}
              onPress={() => openRecord(l.source)}
            />
          ))}
          {digest.decision ? (
            <AppText>
              {digest.decision.author} · {digest.decision.reason}
            </AppText>
          ) : (
            (state.actor === undefined || profile(state).role === 'reviewer') && (
              <>
                <Input label="Revisión del informe" value={reason} onChangeText={set} />
                <Button
                  disabled={!reason.trim()}
                  label="Aprobar informe"
                  onPress={() => decide('Aprobado')}
                />
                <Button
                  disabled={!reason.trim()}
                  variant="secondary"
                  label="Devolver"
                  onPress={() => decide('Devuelto')}
                />
              </>
            )
          )}
          <Correction digest={digest} />
        </>
      )}
    </Stack>
  );
}
export function Reports() {
  const { project, state, commit } = useWorkspace();
  const dates = project.reports.map((r) => r.date.slice(0, 10)).sort();
  const [from, start] = useState(dates[0] ?? today());
  const [to, end] = useState(dates.at(-1) ?? today());
  const count = dates.filter((d) => d >= from && d <= to).length;
  return (
    <Stack>
      {(state.actor === undefined || profile(state).role === 'reviewer') && (
        <>
          <DayPicker label="Desde" value={from} onChange={start} />
          <DayPicker label="Hasta" value={to} onChange={end} />
          <Button
            disabled={!count}
            label={'Generar informe · ' + count}
            onPress={() => commit((s) => change(s, period(s.projects[s.active]!, from, to)))}
          />
          {!count && <AppText tone="muted">No hay registros para este período.</AppText>}
        </>
      )}
      {!project.digests?.length && <AppText tone="muted">Aún no hay informes.</AppText>}
      {project.digests?.map((d) => (
        <Version key={d.id} digest={d} />
      ))}
    </Stack>
  );
}
