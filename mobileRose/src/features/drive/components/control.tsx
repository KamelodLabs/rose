import { canReview } from '@/shared/workspace/coordination';
import { Row } from '@/shared/ui/section';
import { useState } from 'react';
import { useWorkspace } from '@/shared/workspace/provider';
import { organize, reviewReport, type Decision } from '@/shared/workspace/operations';
import type { Report, Attachment } from '@/shared/workspace/model';
import { Button } from '@/shared/ui/button';
import { Stack } from '@/shared/ui/screen';
import { AppText } from '@/shared/ui/text';
import { Input } from '@/shared/ui/input';

export function ReviewLog({ report }: { report: Report }) {
  const { commit, state } = useWorkspace();
  const [note, setNote] = useState('');
  function review(status: Decision['status']) {
    if (commit((s) => reviewReport(s, report.reportId ?? report.date, status, note))) setNote('');
  }
  return (
    <Stack>
      <AppText variant="heading">Control local</AppText>
      {report.reviews?.map((item) => (
        <Stack key={item.date}>
          <AppText variant="small">
            {item.status} · {item.reviewer} · {new Date(item.date).toLocaleString('es-MX')}
          </AppText>
          <AppText>{item.note}</AppText>
        </Stack>
      ))}
      {report.reviews?.[0]?.status === 'Aprobado' ? null : canReview(state) &&
        state.actor !== report.author ? (
        <>
          <Input label="Motivo de la decisión" value={note} onChangeText={setNote} />
          <Button
            label="Aprobar reporte"
            disabled={!note.trim()}
            onPress={() => review('Aprobado')}
          />
          <Button
            label="Solicitar corrección"
            variant="secondary"
            disabled={!note.trim()}
            onPress={() => review('Observado')}
          />
        </>
      ) : (
        <AppText tone="muted">Selecciona un revisor distinto del autor en Plan.</AppText>
      )}
    </Stack>
  );
}
export function Folder({ file, close }: { file: Attachment; close: () => void }) {
  const { commit, project } = useWorkspace();
  const [name, set] = useState('');
  const [open, show] = useState(false);
  const [failed, fail] = useState(false);
  const folders = [
    ...new Set([
      '',
      'Planos',
      'Contratos',
      'Fotografías',
      ...project.documents.map((d) => d.folder || ''),
      ...project.reports.flatMap((r) => r.files.map((f) => f.folder || '')),
    ]),
  ];
  function move(folder: string) {
    if (commit((s) => organize(s, file.uri, folder))) close();
    else fail(true);
  }
  if (!open)
    return <Button label="Mover a carpeta" variant="secondary" onPress={() => show(true)} />;
  return (
    <Stack>
      <AppText tone="muted">
        El cambio de carpeta incluye las versiones anteriores del documento.
      </AppText>
      {failed && (
        <AppText tone="danger">
          No se pudo mover. Revisa si ya existe un documento con ese nombre y el estado del
          guardado.
        </AppText>
      )}
      {folders.map((f) => (
        <Row
          key={f}
          icon="folder"
          label={f || 'Sin carpeta'}
          selected={f === (file.folder || '')}
          onPress={() => move(f)}
        />
      ))}
      <Input label="Carpeta nueva" value={name} onChangeText={set} />
      <Button label="Crear y mover" disabled={!name.trim()} onPress={() => move(name.trim())} />
    </Stack>
  );
}
