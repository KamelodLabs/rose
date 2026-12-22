import { useMemo, useState } from 'react';
import { useRouter } from 'expo-router';
import { fileResults, fileTerms } from '@/shared/workspace/library';
import { useWorkspace } from '@/shared/workspace/provider';
import { Document } from '@/shared/ui/document';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Stack } from '@/shared/ui/screen';
import { AppText } from '@/shared/ui/text';
import { Choices, dateLabel } from '@/shared/ui/section';
import { usePage } from '@/shared/ui/pages';

function caption(
  file: ReturnType<typeof fileResults>[number]['file'],
  report: ReturnType<typeof fileResults>[number]['report'],
) {
  return file.filing?.[0]?.title || (report && file.image ? 'Foto · ' + report.title : file.name);
}
export function FileAnswer({ prompt, index }: { prompt: string; index?: number }) {
  const { project, openRecord } = useWorkspace();
  const router = useRouter();
  const task = index === undefined ? undefined : project.tasks[index];
  const [query, set] = useState(() => fileTerms(prompt, task?.title));
  const [kind, filter] = useState(/\bpdfs?\b/i.test(prompt) ? 'PDF' : 'Todo');
  const target = task?.activityId ?? task?.title;
  const results = useMemo(
    () => fileResults(project, target, query, kind === 'PDF'),
    [project, target, query, kind],
  );
  const page = usePage(results, JSON.stringify([target, query, kind]));
  return (
    <Stack>
      <AppText variant="mono" tone="accent">
        {prompt}
      </AppText>
      <AppText variant="heading">Archivos · {task?.title ?? project.name}</AppText>
      <Input label="Nombre, etiqueta o autor" value={query} onChangeText={set} />
      <Choices options={['Todo', 'PDF']} value={kind} select={filter} />
      <AppText accessibilityLiveRegion="polite">
        {results.length
          ? results.length + ' en el catálogo actual'
          : 'Sin coincidencias. Prueba con otro nombre o etiqueta.'}
      </AppText>
      {page.controls}
      {page.items.map(({ file, report, task, date }) => (
        <Stack key={file.uri}>
          <Document file={file} label={caption(file, report)} />
          {!!report?.note && <AppText numberOfLines={2}>{report.note}</AppText>}
          <AppText variant="small" tone="muted">
            {[file.folder, task?.title, file.version && 'V' + file.version, date && dateLabel(date)]
              .filter(Boolean)
              .join(' · ')}
          </AppText>
          {report && (
            <Button
              label="Ver reporte"
              variant="quiet"
              onPress={() => {
                openRecord(report.reportId ?? report.date);
                router.push('/drive');
              }}
            />
          )}
        </Stack>
      ))}
      <Button
        label="Explorar archivos"
        variant="secondary"
        onPress={() => {
          openRecord('');
          router.push('/drive');
        }}
      />
    </Stack>
  );
}
