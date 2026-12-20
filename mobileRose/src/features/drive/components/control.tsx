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
    if (commit((s) => reviewReport(s, report.date, status, note))) setNote('');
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
      {state.actor !== undefined && state.role === 'reviewer' && state.actor !== report.author ? (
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
export function Folder({ file }: { file: Attachment }) {
  const { commit } = useWorkspace();
  const [folder, setFolder] = useState(file.folder ?? '');
  return (
    <Stack>
      <Input label="Carpeta" value={folder} onChangeText={setFolder} placeholder="Ej. Nivel 8" />
      <Button
        label="Mover archivo"
        variant="quiet"
        disabled={folder.trim() === (file.folder ?? '')}
        onPress={() => commit((s) => organize(s, file.uri, folder))}
      />
    </Stack>
  );
}
