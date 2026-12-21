import { useState } from 'react';
import { Share } from 'react-native';
import { today, type Entry } from '../workspace/agent';
import { applyPatch, type Workspace } from '../workspace/model';
import { narrative, period, previewLines, profile, type Digest } from '../workspace/workday';
import { reportRange } from '../workspace/report-range';
import { useWorkspace } from '../workspace/provider';
import { usePage } from './pages';
import { Button } from './button';
import { Row, Choices, dateLabel } from './section';
import { DayPicker } from './picker';
import { Input } from './input';
import { AppText } from './text';
import { Stack } from './screen';

export function ReportSources({ lines }: { lines: Digest['lines'] }) {
  const { openRecord } = useWorkspace();
  const page = usePage(lines, lines[0]?.source ?? '');
  return (
    <>
      {page.controls}
      {page.items.map((l) => (
        <Row
          key={l.source}
          label={l.title + ' · ' + dateLabel(l.date)}
          detail={l.text}
          onPress={() => openRecord(l.source)}
        />
      ))}
    </>
  );
}
function publish(
  s: Workspace,
  range: { from: string; to: string },
  preview: Pick<Digest, 'summary' | 'focusTask' | 'lines' | 'request'>,
) {
  const project = s.projects[s.active]!;
  if (s.actor !== undefined && profile(s).role !== 'reviewer') return s;
  const next = period(project, range.from, range.to, preview);
  if (project === next) return s;
  const history = preview.request
    ? project.history?.map((e) =>
        e.created === preview.request && e.periodReport
          ? { ...e, status: 'done' as const, body: 'Informe · v' + next.digests![0]!.version }
          : e,
      )
    : project.history;
  return applyPatch(s, { digests: next.digests, history });
}
export function ReportOutput({ digest: d }: { digest: Digest }) {
  const { project } = useWorkspace();
  const [error, warn] = useState(false);
  function share() {
    const message = [
      project.name,
      'Informe · v' + d.version,
      d.from + ' – ' + d.to,
      d.decision?.status ?? 'En revisión',
      d.decision?.date,
      d.decision?.author,
      d.decision?.reason,
      d.correction?.note,
      d.summary && 'Estado de los registros al corte',
      d.summary,
      ...d.lines.map((l) => [l.date, l.title, l.text, 'Registro ' + l.source].join(' · ')),
    ]
      .filter(Boolean)
      .join('\n');
    Share.share({ message }).catch(() => warn(true));
  }
  return (
    <>
      <Button variant="quiet" label="Compartir informe" onPress={share} />
      {error && <AppText tone="danger">No se pudo compartir.</AppText>}
    </>
  );
}
export function ReportBuilder({ entry }: { entry?: Entry }) {
  const { project } = useWorkspace();
  const saved = entry && project.digests?.find((d) => d.request === entry.created);
  if (saved)
    return (
      <Stack>
        <AppText variant="heading">
          Informe · v{saved.version} · {saved.decision?.status ?? 'En revisión'}
        </AppText>
        <AppText>
          {dateLabel(saved.from)} – {dateLabel(saved.to)}
        </AppText>
        {saved.decision && (
          <AppText>
            {saved.decision.author} · {dateLabel(saved.decision.date)} · {saved.decision.reason}
          </AppText>
        )}
        {!!saved.summary && (
          <>
            <AppText variant="label" tone="muted">
              Estado de los registros al corte
            </AppText>
            <AppText>{saved.summary}</AppText>
          </>
        )}
        <ReportSources lines={saved.lines} />
        <ReportOutput digest={saved} />
      </Stack>
    );
  if (entry?.status === 'canceled') return <AppText>Informe descartado</AppText>;
  return <Builder entry={entry} />;
}
function Builder({ entry }: { entry?: Entry }) {
  const { project, commit } = useWorkspace();
  const task = project.tasks[entry ? entry.task : project.selected]!;
  const [range, set] = useState(() => {
    if (entry) return reportRange(entry.prompt, entry.original || today());
    const dates = project.reports.map((r) => r.date.slice(0, 10)).sort();
    return { from: dates[0] ?? today(), to: dates.at(-1) ?? today() };
  });
  const [single, choose] = useState(entry?.scope === 'task');
  const focusTask = single ? (task.activityId ?? task.title) : undefined;
  const [summary, edit] = useState('');
  const [edited, mark] = useState(false);
  const [snapshot, preview] = useState<Digest['lines']>();
  const [message, tell] = useState('');
  function review() {
    const lines = previewLines(project, range.from, range.to, focusTask);
    tell(lines.length ? '' : 'No hay registros en este periodo y alcance.');
    if (!edited) edit(narrative(project, lines));
    preview(lines.length ? lines : undefined);
  }
  function save() {
    if (!snapshot) return;
    const ok = commit((s) =>
      publish(s, range, { summary, lines: snapshot, focusTask, request: entry?.created }),
    );
    tell(ok ? 'Informe en revisión' : 'Revisa las fuentes y los permisos antes de continuar.');
    preview(undefined);
    if (ok) {
      edit('');
      mark(false);
    }
  }
  return (
    <Stack>
      <AppText variant="heading">Preparar informe</AppText>
      <AppText tone="muted">Solo se incluyen registros disponibles en el periodo.</AppText>
      <DayPicker
        label="Desde"
        value={range.from}
        onChange={(from) => {
          set({ ...range, from });
          preview(undefined);
        }}
      />
      <DayPicker
        label="Hasta"
        value={range.to}
        onChange={(to) => {
          set({ ...range, to });
          preview(undefined);
        }}
      />
      <Choices
        options={['Toda la obra', task.title]}
        value={single ? task.title : 'Toda la obra'}
        select={(v) => {
          choose(v === task.title);
          preview(undefined);
        }}
      />
      {!!message && <AppText accessibilityLiveRegion="polite">{message}</AppText>}
      {snapshot ? (
        <>
          <AppText variant="heading">Vista previa · {snapshot.length} registros</AppText>
          <Input
            label="Síntesis del informe"
            value={summary}
            onChangeText={(value) => {
              mark(true);
              edit(value);
            }}
            multiline
            maxLength={8000}
          />
          <ReportSources lines={snapshot} />
          <Button label="Enviar a revisión" onPress={save} />
          <Button label="Volver al periodo" variant="quiet" onPress={() => preview(undefined)} />
        </>
      ) : (
        <Button
          label="Vista previa del informe"
          disabled={range.from > range.to}
          onPress={review}
        />
      )}
      {entry && (
        <Button
          label="Descartar propuesta"
          variant="quiet"
          onPress={() =>
            commit((s) => {
              const p = s.projects[s.active]!;
              return applyPatch(s, {
                history: p.history?.map((e) =>
                  e.created === entry.created && e.status === 'review'
                    ? { ...e, status: 'canceled' }
                    : e,
                ),
              });
            })
          }
        />
      )}
    </Stack>
  );
}
