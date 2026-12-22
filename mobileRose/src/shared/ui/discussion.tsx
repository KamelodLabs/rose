import { useState } from 'react';
import { useWorkspace } from '@/shared/workspace/provider';
import { post } from '@/shared/workspace/discussion';
import type { Report } from '@/shared/workspace/model';
import { Button } from './button';
import { Stack } from './screen';
import { Input } from './input';
import { Choices } from './section';
import { AppText } from './text';
export function Discussion({ taskId, report }: { taskId?: string; report?: Report }) {
  const { project, commit, state } = useWorkspace();
  const [open, toggle] = useState(false);
  const [note, set] = useState('');
  const [target, pick] = useState('Reporte');
  const threads =
    project.threads?.filter(
      (t) => t.taskId === taskId && (!report || t.reportId === report.reportId),
    ) ?? [];
  const files = report?.files.map((f, i) => i + 1 + ' · ' + f.name) ?? [];
  if (!taskId) return null;
  const index = files.indexOf(target);
  function send() {
    if (
      taskId &&
      commit((s) =>
        post(s, {
          taskId,
          note,
          reportId: report?.reportId,
          fileIndex: index === -1 ? undefined : index,
        }),
      )
    )
      set('');
  }
  return (
    <Stack>
      <Button
        variant="quiet"
        label={'Conversación · ' + threads.length}
        onPress={() => toggle(!open)}
      />
      {open && (
        <Stack>
          {threads.map((t) => (
            <AppText key={t.id}>
              {t.owner} · {t.events.map((e) => e.author + ': ' + e.note).join('\n')}
            </AppText>
          ))}
          {state.role !== 'reader' && (
            <>
              {files.length > 0 && (
                <Choices value={target} options={['Reporte', ...files]} select={pick} />
              )}
              <Input label="Comentario" value={note} onChangeText={set} multiline />
              {project.members?.map((m) => (
                <Button
                  key={m.name}
                  label={'@' + m.name}
                  variant="quiet"
                  onPress={() => set(note + '@' + m.name + ' ')}
                />
              ))}
              <Button label="Publicar" disabled={!note.trim()} onPress={send} />
            </>
          )}
          <AppText tone="muted">
            Responde y consulta decisiones en Inicio · Coordinación y costos.
          </AppText>
        </Stack>
      )}
    </Stack>
  );
}
