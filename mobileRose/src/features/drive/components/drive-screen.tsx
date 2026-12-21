import { fields, keys, shiftText } from '@/shared/workspace/shift';
import { open, issueStatus } from '@/shared/workspace/workday';
import { ReportPhotos } from '@/shared/ui/report-photos';
import { usePage } from '@/shared/ui/pages';
import { Discussion } from '@/shared/ui/discussion';
import { Sheet } from '@/shared/ui/picker';
import { visits } from '@/shared/workspace/handoff';
import { Row, Choices, Mast, dateLabel } from '@/shared/ui/section';
import { Handoff } from './handoff';
import { Document } from '@/shared/ui/document';
import { indexFiles, type Indexed } from '@/shared/workspace/library';
import { FileInfo, Documents } from './documents';
import { ReviewLog } from './control';
import { Incident, Reports } from './workday';
import { Input } from '@/shared/ui/input';
import { useMemo, useState } from 'react';
import { Share, View } from 'react-native';
import { useWorkspace } from '@/shared/workspace/provider';
import { pick } from '@/shared/workspace/storage';
import { recentReports, attach, type Report } from '@/shared/workspace/model';
import { AppText } from '@/shared/ui/text';
import { Button } from '@/shared/ui/button';
import { WorkspacePanes, useWideWorkspace, Screen, Stack } from '@/shared/ui/screen';

function ReportDetail({ report }: { report: Report }) {
  const { project } = useWorkspace();
  const [error, setError] = useState(false);

  const date = new Date(report.date).toLocaleString('es-MX');
  const summary = report.title + ' · ' + report.quantity + ' ' + report.unit;
  async function share() {
    setError(false);
    const status = report.blocked ? 'Bloqueada' : 'En seguimiento';
    const message = [
      project.name,
      date,
      summary,
      status,
      report.note,
      shiftText(report.shiftLog),
    ].join('\n');
    try {
      await Share.share({ message });
    } catch {
      setError(true);
    }
  }
  return (
    <Stack>
      <AppText variant="small" tone="muted">
        {[date, report.authorName].filter(Boolean).join(' · ')}
      </AppText>
      <AppText variant="heading">{summary}</AppText>
      <AppText>{report.note}</AppText>
      {keys
        .filter((k) => report.shiftLog?.[k]?.trim())
        .map((k) => (
          <View key={k} style={{ flexDirection: 'row', gap: 8 }}>
            <AppText tone="muted" style={{ width: '40%' }}>
              {fields[k]}
            </AppText>
            <AppText style={{ flex: 1 }}>{report.shiftLog?.[k]}</AppText>
          </View>
        ))}
      <AppText>{report.blocked ? 'Bloqueada al registrar' : 'En seguimiento al registrar'}</AppText>
      <ReportPhotos report={report} />
      {report.files
        .filter((file) => !file.image)
        .map((file) => (
          <Document key={file.uri} file={file} />
        ))}
      <Discussion taskId={report.activityId} report={report} />
      {report.mode === 'Incidencia' ? <Incident report={report} /> : <ReviewLog report={report} />}
      <Button label="Compartir solo texto" onPress={share} />
      {error && <AppText tone="danger">No se pudo abrir el menú para compartir.</AppText>}
    </Stack>
  );
}

function selectedReport(reports: Report[], record: string) {
  if (!record) return undefined;
  return reports.find((r) => r.reportId === record) ?? reports.find((r) => r.date === record);
}
function displayTab(record: string, selected: string) {
  return record ? 'Bitácora' : selected;
}
function showResults(selected: string, search: string, target: string) {
  return selected !== 'Informes' && (!!search || selected === target);
}
function Inspector({
  report,
  file,
  close,
}: {
  report?: Report;
  file?: Indexed;
  close: () => void;
}) {
  const wide = useWideWorkspace();
  if (!report && !file) return null;
  const title = report ? 'Reporte' : file?.file.image ? 'Fotografía' : 'Documento';
  const body = report ? (
    <ReportDetail key={report.reportId ?? report.date} report={report} />
  ) : (
    <FileInfo key={file!.file.uri} item={file!} close={close} />
  );
  if (!wide)
    return (
      <Sheet title={title} close={close}>
        {body}
      </Sheet>
    );
  return (
    <>
      <Mast
        title={title}
        subtitle={report ? statusOf(report) : file!.file.name}
        action={<Button label="Cerrar" variant="quiet" onPress={close} />}
      />
      {body}
    </>
  );
}
function DriveSupport({ tab, all }: { tab: string; all: Indexed[] }) {
  const { project, openRecord } = useWorkspace();
  const latest = useMemo(() => recentReports(project.reports), [project.reports]);
  return (
    <>
      <Mast title="Actividad reciente" subtitle={project.name} />
      {tab === 'Archivos' && (
        <AppText tone="muted">
          {all.length
            ? 'Selecciona un archivo para consultar su ficha y sus versiones.'
            : 'Agrega el primer archivo de la obra o adjunta una foto en Campo.'}
        </AppText>
      )}
      {!latest.length && <AppText tone="muted">Los reportes de Campo aparecerán aquí.</AppText>}
      {latest.map((r) => (
        <Row
          key={r.reportId ?? r.date}
          label={r.title}
          detail={dateLabel(r.date) + ' · ' + r.note}
          onPress={() => openRecord(r.reportId ?? r.date)}
        />
      ))}
    </>
  );
}
export function DriveScreen() {
  const { state, project, commit, record, openRecord } = useWorkspace();
  const wide = useWideWorkspace();
  const [uri, setUri] = useState('');
  const all = useMemo(() => indexFiles(project), [project]);
  const file = all.find((i) => i.file.uri === uri);
  function inspect(value: string) {
    openRecord('');
    setUri(value);
  }
  const [selectedTab, choose] = useState('Archivos');
  const tab = displayTab(record, selectedTab);
  const [folder, select] = useState('');

  const active = selectedReport(project.reports, record);
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  async function upload() {
    setBusy(true);
    setMessage('');
    try {
      const file = await pick(undefined, true);
      if (file) {
        if (!commit(attach(state, { ...file, folder }, 'project')))
          setMessage('El archivo no se guardó. Revisa el estado de la obra.');
        setSearch('');
      } else setMessage('No se agregó ningún archivo.');
    } catch {
      setMessage(
        'No se pudo copiar el archivo. Elige un archivo compatible de hasta 10 MB y revisa el espacio disponible.',
      );
    } finally {
      setBusy(false);
    }
  }
  const inspector = <Inspector report={active} file={file} close={() => inspect('')} />;
  return (
    <WorkspacePanes support={active || file ? inspector : <DriveSupport tab={tab} all={all} />}>
      <Screen>
        <Mast title="Drive" subtitle={project.name} action={<Handoff />} />
        <Choices
          options={['Archivos', 'Bitácora', 'Informes']}
          value={tab}
          select={(name) => {
            inspect('');
            choose(name);
          }}
        />
        {tab === 'Informes' ? (
          <Reports />
        ) : (
          <Input
            label="Buscar en la obra"
            value={search}
            onChangeText={setSearch}
            placeholder="Archivo, carpeta, tarea o nota"
          />
        )}
        {showResults(tab, search, 'Archivos') ? (
          <>
            {state.actor === undefined && (
              <Button
                label="Agregar archivo"
                icon="upload"
                variant="quiet"
                disabled={busy}
                onPress={upload}
              />
            )}
            {!!message && <AppText accessibilityLiveRegion="polite">{message}</AppText>}
            <Documents
              key={state.active + '-' + state.actor}
              all={all}
              selected={record ? '' : uri}
              inspect={inspect}
              search={search}
              folder={folder}
              select={select}
            />
          </>
        ) : null}
        {showResults(tab, search, 'Bitácora') ? <Journal search={search} /> : null}
        {!wide && inspector}
      </Screen>
    </WorkspacePanes>
  );
}
function statusOf(report: Report) {
  if (report.mode === 'Incidencia') return issueStatus(report.issue?.events.at(-1)?.step);
  return report.reviews?.[0]?.status ?? 'Pendiente';
}
function inQueue(report: Report, filter: string) {
  if (filter === 'Todo') return true;
  if (report.mode === 'Incidencia') return open(report) === (filter === 'Por revisar');
  return (statusOf(report) !== 'Aprobado') === (filter === 'Por revisar');
}
function Journal({ search }: { search: string }) {
  const { project, openRecord, record } = useWorkspace();
  const query = search.trim().toLowerCase();
  const [filter, select] = useState('Todo');
  const reports = useMemo(
    () =>
      project.reports
        .map((r) => ({ r, time: Date.parse(r.date) }))
        .sort((a, b) => b.time - a.time)
        .map((e) => e.r),
    [project.reports],
  );
  const logs = useMemo(() => {
    const visible =
      filter === 'Todo' ? reports : reports.filter((report) => inQueue(report, filter));
    if (!query) return visible;
    return visible.filter((r) =>
      [r.title, r.note, ...r.files.map((f) => f.name)].join(' ').toLowerCase().includes(query),
    );
  }, [reports, query, filter]);
  const page = usePage(logs, JSON.stringify([query, filter]), useWideWorkspace());
  const rounds = useMemo(
    () =>
      filter !== 'Todo'
        ? []
        : visits(project).filter((v) => (v.title + ' ' + v.note).toLowerCase().includes(query)),
    [project, query, filter],
  );
  return (
    <Stack>
      <Choices options={['Todo', 'Por revisar', 'Cerrados']} value={filter} select={select} />
      <AppText variant="heading">Registros · {logs.length + rounds.length}</AppText>
      {page.controls}
      {page.items.map((r) => (
        <Row
          key={r.reportId ?? r.date}
          selected={record === (r.reportId ?? r.date)}
          label={r.title + ' · ' + r.quantity + ' ' + r.unit}
          detail={statusOf(r) + ' · ' + dateLabel(r.date) + ' · ' + r.note}
          icon="file-text"
          onPress={() => openRecord(r.reportId ?? r.date)}
        />
      ))}
      {rounds.map((v) => (
        <Stack key={v.date}>
          <AppText variant="heading">Visita · {v.title}</AppText>
          <AppText tone="muted">
            {dateLabel(v.date)} · {v.note}
          </AppText>
        </Stack>
      ))}
    </Stack>
  );
}
