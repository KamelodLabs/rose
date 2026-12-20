import { Sheet } from '@/shared/ui/picker';
import { visits } from '@/shared/workspace/handoff';
import { Row, Choices, Mast, dateLabel } from '@/shared/ui/section';
import { Handoff } from './handoff';
import { Folder, ReviewLog } from './control';
import { Incident, Reports } from './workday';
import { Input } from '@/shared/ui/input';
import { useEffect, useState } from 'react';
import { Share, Image } from 'react-native';
import { useWorkspace } from '@/shared/workspace/provider';
import { pick, preview, release } from '@/shared/workspace/storage';
import { attach, type Attachment, type Report } from '@/shared/workspace/model';
import { AppText } from '@/shared/ui/text';
import { Button } from '@/shared/ui/button';
import { Screen, Stack } from '@/shared/ui/screen';

function Document({ file }: { file: Attachment }) {
  const [error, setError] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  useEffect(
    () => () => {
      if (open) release(open);
    },
    [open],
  );
  async function view() {
    setError(false);
    if (open) {
      setOpen(null);
      return;
    }
    try {
      setOpen(await preview(file));
    } catch {
      setError(true);
    }
  }
  return (
    <Stack>
      <Button
        icon={file.image ? 'image' : 'file-text'}
        variant="secondary"
        label={file.name}
        onPress={view}
      />
      {open && (
        <Image
          accessibilityLabel={file.name}
          source={{ uri: open }}
          resizeMode="contain"
          style={{ height: 240, width: '100%' }}
          onError={() => setError(true)}
        />
      )}
      {error && <AppText tone="danger">Archivo no disponible o sin visor compatible.</AppText>}
    </Stack>
  );
}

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
      {report.files.map((file) => (
        <Document key={file.uri} file={file} />
      ))}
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
  const [file, inspect] = useState<Attachment>();
  const active = project.reports.find((r) => r.reportId === record || r.date === record);
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  async function upload() {
    setBusy(true);
    setMessage('');
    try {
      const file = await pick();
      if (file) {
        commit(attach(state, { ...file, folder }, 'project'));
        setSearch('');
      } else setMessage('No se agregó ningún archivo.');
    } catch {
      setMessage(
        'No se pudo copiar el archivo. Elige una imagen o PDF de hasta 10 MB y revisa el espacio disponible.',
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
          <Documents search={search} folder={folder} select={select} inspect={inspect} />
        </>
      ) : null}
      {showResults(tab, search, 'Bitácora') ? <Journal search={search} /> : null}
      {active && (
        <Sheet title="Reporte" close={() => openRecord('')}>
          <ReportDetail report={active} />
        </Sheet>
      )}
      {file && (
        <Sheet title="Documento" close={() => inspect(undefined)}>
          <Document file={file} />
          {state.actor === undefined && <Folder file={file} close={() => inspect(undefined)} />}
        </Sheet>
      )}
    </Screen>
  );
}

function Documents({
  search,
  folder,
  select,
  inspect,
}: {
  search: string;
  folder: string;
  select: (f: string) => void;
  inspect: (f: Attachment) => void;
}) {
  const { project } = useWorkspace();
  const folders = [
    ...new Set(project.documents.map((d) => d.folder).filter((v): v is string => !!v)),
  ];
  const matches = project.documents.filter((f) =>
    search
      ? [f.name, f.folder].join(' ').toLowerCase().includes(search.toLowerCase())
      : (f.folder || '') === folder,
  );
  return (
    <Stack>
      {!search && folder ? (
        <Button label={'Volver · ' + folder} variant="quiet" onPress={() => select('')} />
      ) : null}
      {!search &&
        !folder &&
        folders.map((f) => <Row icon="folder" key={f} label={f} onPress={() => select(f)} />)}
      {matches.map((f) => (
        <Row
          key={f.uri}
          label={f.name}
          name={f.name}
          detail={search ? f.folder : undefined}
          icon={f.image ? 'image' : 'file-text'}
          onPress={() => inspect(f)}
        />
      ))}
      {!matches.length && (!!folder || !!search || !folders.length) && (
        <AppText tone="muted">Sin documentos en esta vista.</AppText>
      )}
    </Stack>
  );
}

function Journal({ search }: { search: string }) {
  const { project, openRecord } = useWorkspace();
  const match = (text: string) => text.toLowerCase().includes(search.toLowerCase());
  const logs = project.reports.filter((r) =>
    match([r.title, r.note, ...r.files.map((f) => f.name)].join(' ')),
  );
  const rounds = visits(project).filter((v) => match(v.title + ' ' + v.note));
  return (
    <Stack>
      <AppText variant="heading">Registros · {logs.length + rounds.length}</AppText>
      {logs.map((r) => (
        <Row
          key={r.reportId ?? r.date}
          label={r.title + ' · ' + r.quantity + ' ' + r.unit}
          detail={dateLabel(r.date) + ' · ' + r.note}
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
