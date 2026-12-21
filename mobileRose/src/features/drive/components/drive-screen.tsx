import { open, issueStatus } from '@/shared/workspace/workday';
import { ReportPhotos } from '@/shared/ui/report-photos';
import { usePage } from '@/shared/ui/pages';
import { Discussion } from '@/shared/ui/discussion';
import { Sheet } from '@/shared/ui/picker';
import { visits } from '@/shared/workspace/handoff';
import { Row, Choices, Mast, dateLabel } from '@/shared/ui/section';
import { Handoff } from './handoff';
import { Document } from '@/shared/ui/document';
import { Documents } from './documents';
import { ReviewLog } from './control';
import { Incident, Reports } from './workday';
import { Input } from '@/shared/ui/input';
import { useMemo, useState } from 'react';
import { Share } from 'react-native';
import { useWorkspace } from '@/shared/workspace/provider';
import { pick } from '@/shared/workspace/storage';
import { attach, type Report } from '@/shared/workspace/model';
import { AppText } from '@/shared/ui/text';
import { Button } from '@/shared/ui/button';
import { Screen, Stack } from '@/shared/ui/screen';

function ReportDetail({ report }: { report: Report }) {
  const { project } = useWorkspace();
  const [error, setError] = useState(false);

  const date = new Date(report.date).toLocaleString('es-MX');
  const summary = report.title + ' · ' + report.quantity + ' ' + report.unit;
  async function share() {
    setError(false);
    const status = report.blocked ? 'Bloqueada' : 'En seguimiento';
    const message = [project.name, date, summary, status, report.note].join('\n');
    try {
      await Share.share({ message });
    } catch {
      setError(true);
    }
  }
  return (
    <Stack>
      <AppText variant="small" tone="muted">
        {date} · {report.authorName}
      </AppText>
      <AppText variant="heading">{summary}</AppText>
      <AppText>{report.note}</AppText>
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

function displayTab(record: string, selected: string) {
  if (selected === 'Informes') return selected;
  return record ? 'Bitácora' : selected;
}
function showResults(selected: string, search: string, target: string) {
  return selected !== 'Informes' && (!!search || selected === target);
}
export function DriveScreen() {
  const { state, project, commit, record, openRecord } = useWorkspace();
  const [selectedTab, choose] = useState('Archivos');
  const tab = displayTab(record, selectedTab);
  const [folder, select] = useState('');

  const active = record
    ? project.reports.find((r) => r.reportId === record || r.date === record)
    : undefined;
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
  return (
    <Screen>
      <Mast title="Drive" subtitle={project.name} action={<Handoff />} />
      <Choices
        options={['Archivos', 'Bitácora', 'Informes']}
        value={tab}
        select={(name) => {
          openRecord('');
          choose(name);
        }}
      />
      {selectedTab === 'Informes' ? (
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
          <Documents search={search} folder={folder} select={select} />
        </>
      ) : null}
      {showResults(tab, search, 'Bitácora') ? <Journal search={search} /> : null}
      {active && (
        <Sheet title="Reporte" close={() => openRecord('')}>
          <ReportDetail key={active.reportId ?? active.date} report={active} />
        </Sheet>
      )}
    </Screen>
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
  const { project, openRecord } = useWorkspace();
  const query = search.trim().toLowerCase();
  const [filter, select] = useState('Todo');
  const reports = project.reports;
  const logs = useMemo(() => {
    const visible =
      filter === 'Todo' ? reports : reports.filter((report) => inQueue(report, filter));
    if (!query) return visible;
    return visible.filter((r) =>
      [r.title, r.note, ...r.files.map((f) => f.name)].join(' ').toLowerCase().includes(query),
    );
  }, [reports, query, filter]);
  const page = usePage(logs, JSON.stringify([query, filter]));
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
