import { Handoff } from './handoff';
import { Folder, ReviewLog } from './control';
import { Input } from '@/shared/ui/input';
import { useEffect, useState } from 'react';
import { Share, Image } from 'react-native';
import { useWorkspace } from '@/shared/workspace/provider';
import { pick, preview, release } from '@/shared/workspace/storage';
import { attach, type Attachment, type Report } from '@/shared/workspace/model';
import { PageHeader } from '@/shared/ui/page-header';
import { AppText } from '@/shared/ui/text';
import { Button } from '@/shared/ui/button';
import { Card } from '@/shared/ui/card';
import { Screen, Stack } from '@/shared/ui/screen';
import { SectionTitle } from '@/shared/ui/section-title';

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
  const [expanded, setExpanded] = useState(false);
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
    <Card>
      <Stack>
        <AppText variant="small" tone="muted">
          {date}
        </AppText>
        <AppText variant="heading">{summary}</AppText>
        <AppText numberOfLines={expanded ? undefined : 2}>{report.note}</AppText>
        <Button
          label={expanded ? 'Ocultar detalle' : 'Ver detalle · Archivos: ' + report.files.length}
          variant="secondary"
          onPress={() => setExpanded(!expanded)}
        />
        {expanded && (
          <>
            <AppText>
              {report.blocked ? 'Bloqueada al registrar' : 'En seguimiento al registrar'}
            </AppText>
            {report.files.map((file) => (
              <Document key={file.uri} file={file} />
            ))}
            <ReviewLog report={report} />
            <Button label="Compartir solo texto" onPress={share} />
            {error && <AppText tone="danger">No se pudo abrir el menú para compartir.</AppText>}
          </>
        )}
      </Stack>
    </Card>
  );
}

export function DriveScreen() {
  const { state, project, commit } = useWorkspace();
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  async function upload() {
    setBusy(true);
    setMessage('');
    try {
      const file = await pick();
      if (file) commit(attach(state, file, 'project'));
      else setMessage('No se agregó ningún archivo.');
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
      <PageHeader
        title="Drive"
        meta={project.name}
        description="Archivos de obra y reportes guardados en este dispositivo."
      />
      <Button
        label="Agregar archivo"
        icon="upload"
        disabled={busy || state.actor !== undefined}
        onPress={upload}
      />
      {!!message && <AppText accessibilityLiveRegion="polite">{message}</AppText>}
      <Input label="Buscar por archivo o carpeta" value={search} onChangeText={setSearch} />
      {project.documents
        .filter((f) =>
          (f.name + ' ' + (f.folder ?? '')).toLowerCase().includes(search.toLowerCase()),
        )
        .map((file) => (
          <Stack key={file.uri}>
            <Document file={file} />
            {state.actor === undefined && <Folder file={file} />}
          </Stack>
        ))}
      <Handoff />
      <SectionTitle title={'Bitácora · ' + project.reports.length} />
      {!project.reports.length && (
        <AppText tone="muted">Guarda tu primer reporte en Campo para verlo aquí.</AppText>
      )}
      {project.reports.map((report) => (
        <ReportDetail key={report.date} report={report} />
      ))}
    </Screen>
  );
}
