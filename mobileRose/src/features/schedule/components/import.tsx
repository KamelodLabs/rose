import { useState } from 'react';
import { Button } from '@/shared/ui/button';
import { AppText } from '@/shared/ui/text';
import { Input } from '@/shared/ui/input';
import { Stack } from '@/shared/ui/screen';
import { useWorkspace } from '@/shared/workspace/provider';
import { parseSchedule } from '@/shared/workspace/handoff';
import { appendSchedule } from '@/shared/workspace/model';
import { pickSchedule } from '@/shared/workspace/storage';
import { usePage } from '@/shared/ui/pages';
import { Sheet } from '@/shared/ui/picker';
import { dateLabel } from '@/shared/ui/section';

type Rows = ReturnType<typeof parseSchedule>;
function Preview({ rows }: { rows: Rows }) {
  const page = usePage(rows, 'csv', true);
  return (
    <Stack>
      <AppText variant="heading">
        {rows.length === 1 ? '1 actividad nueva' : rows.length + ' actividades nuevas'}
      </AppText>
      {page.controls}
      {page.items.map((r) => (
        <AppText key={r.title}>
          {r.title} · {dateLabel(r.due)}
        </AppText>
      ))}
    </Stack>
  );
}

export function ImportSchedule({ close, done }: { close: () => void; done: () => void }) {
  const { project, commit } = useWorkspace();
  const [csv, setCsv] = useState('');
  const [error, tell] = useState('');
  const [busy, wait] = useState(false);
  const [review, setReview] = useState<{ project: typeof project; rows: Rows }>();
  function edit(text: string) {
    setCsv(text);
    tell('');
    setReview(undefined);
  }
  function inspect(text: string) {
    try {
      setReview({ project, rows: parseSchedule(text, project) });
      tell('');
    } catch (e) {
      tell((e as Error).message);
    }
  }
  async function choose() {
    wait(true);
    try {
      const text = await pickSchedule();
      if (text !== null) {
        edit(text);
        inspect(text);
      }
    } catch (e) {
      tell(
        (e as Error).message.includes('64 KB')
          ? 'Elige un CSV de hasta 64 KB.'
          : 'No se pudo leer el archivo. Elige un CSV en UTF-8.',
      );
    } finally {
      wait(false);
    }
  }
  function apply() {
    if (!review) return;
    if (commit((s) => appendSchedule(s, review.project, review.rows))) done();
    else {
      setReview(undefined);
      tell('No se confirmó la importación. Revisa las actividades y vuelve a comprobar las filas.');
    }
  }
  return (
    <Sheet title="Importar CSV" closeLabel="Volver" close={close}>
      <AppText>{project.name} · Hasta 100 actividades nuevas. Las existentes se conservan.</AppText>
      {!!error && (
        <AppText accessibilityRole="alert" tone="danger">
          {error}
        </AppText>
      )}
      {review ? (
        <Stack>
          <Button label="Confirmar importación" onPress={apply} />
          <Button label="Editar filas" variant="quiet" onPress={() => setReview(undefined)} />
          <Preview rows={review.rows} />
        </Stack>
      ) : (
        <>
          <Button
            label={busy ? 'Leyendo archivo…' : 'Elegir archivo CSV'}
            disabled={busy}
            onPress={choose}
          />
          <Input
            label="O pega las columnas Tarea y Fecha"
            multiline
            editable={!busy}
            value={csv}
            maxLength={65537}
            onChangeText={edit}
            placeholder={'Tarea,Fecha\nAcero,2027-02-04'}
          />
          <AppText tone="muted">
            Fechas AAAA-MM-DD. Separa las columnas con coma, punto y coma o tabulación.
          </AppText>
          <Button
            label="Revisar fechas"
            variant="secondary"
            disabled={busy || !csv.trim()}
            onPress={() => inspect(csv)}
          />
        </>
      )}
    </Sheet>
  );
}
