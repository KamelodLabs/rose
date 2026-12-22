import { useState } from 'react';
import { originalBytes } from '@/shared/workspace/storage';
import { planFile } from '@/shared/workspace/plan-file';
import { Button } from './button';
import { AppText } from './text';
import { Sheet } from './picker';
import { Input } from './input';
import { dateLabel } from './section';
import { usePage } from './pages';
import { Stack } from './screen';
function date(value: string) {
  if (!value) return 'Sin fecha';
  const day = value.slice(0, 10);
  if (!Number.isFinite(Date.parse(day)) || new Date(day).toISOString().slice(0, 10) !== day)
    return 'Fecha inválida';
  return (
    dateLabel(day) +
    (value.length > 10 ? ' ' + value.slice(11).replace(/^(\d{2}:\d{2}):00$/, '$1') : '')
  );
}
type Preview = ReturnType<typeof planFile>;
function Results({ preview }: { preview: Preview }) {
  const [query, set] = useState('');
  const term = query.trim().toLowerCase();
  const rows = preview.rows.filter((r) => (r.code + ' ' + r.title).toLowerCase().includes(term));
  const page = usePage(rows, term);
  return (
    <>
      <Input label="Actividad o identificador" value={query} onChangeText={set} />
      <AppText tone="muted">
        {rows.length} de {preview.rows.length} · Horario del archivo
      </AppText>
      {page.controls}
      {page.items.map((item, i) => (
        <Stack key={item.code + ':' + i}>
          <AppText variant="heading">{item.title}</AppText>
          <AppText variant="label" tone="muted">
            ID {item.code}
          </AppText>
          <AppText>
            {date(item.from)} → {date(item.due)}
          </AppText>
        </Stack>
      ))}
    </>
  );
}
export function PlanPreview({ uri, format }: { uri: string; format: string }) {
  const [preview, show] = useState<Preview>();
  const [busy, set] = useState(false);
  const [error, tell] = useState('');
  async function read() {
    set(true);
    tell('');
    try {
      show(planFile(await originalBytes(uri), format));
    } catch {
      tell(
        'No se pudo mostrar el programa. Usa un XML de Project o Primavera o un XER en UTF-8 de hasta 2 MB. Puedes guardar el original.',
      );
    } finally {
      set(false);
    }
  }
  return (
    <>
      <Button
        label={busy ? 'Leyendo programa…' : 'Consultar actividades'}
        onPress={read}
        disabled={busy}
      />
      {!!error && <AppText tone="danger">{error}</AppText>}
      {preview && (
        <Sheet title={preview.caption} close={() => show(undefined)}>
          <Results preview={preview} />
        </Sheet>
      )}
    </>
  );
}
