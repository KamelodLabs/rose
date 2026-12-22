import { useState } from 'react';
import { originalBytes } from '@/shared/workspace/storage';
import { ifcIndex } from '@/shared/workspace/ifc-index';
import { Button } from './button';
import { AppText } from './text';
import { Sheet } from './picker';
import { Input } from './input';
import { usePage } from './pages';
import { Stack } from './screen';
type Index = ReturnType<typeof ifcIndex>;
function Elements({ index }: { index: Index }) {
  const [query, set] = useState('');
  const term = query.trim().toLowerCase();
  const rows = index.rows.filter((r) =>
    Object.values(r).some((v) => v.toLowerCase().includes(term)),
  );
  const page = usePage(rows, term);
  return (
    <>
      <Input label="Nombre, tipo, número o GUID" value={query} onChangeText={set} />
      <AppText tone="muted">
        {rows.length} de {index.rows.length} · Índice parcial de elementos. Abre el modelo en la web
        para ver la geometría.
      </AppText>
      {page.controls}
      {page.items.map((r) => (
        <Stack key={r.code}>
          <AppText variant="heading">{r.name || r.kind}</AppText>
          <AppText>
            {r.kind} · {r.code}
          </AppText>
          <AppText selectable tone="muted">
            {r.guid}
          </AppText>
        </Stack>
      ))}
    </>
  );
}
export function IfcPreview({ uri }: { uri: string }) {
  const [index, show] = useState<Index>();
  const [error, fail] = useState(false);
  const [busy, set] = useState(false);
  async function read() {
    set(true);
    fail(false);
    try {
      show(ifcIndex(await originalBytes(uri)));
    } catch {
      fail(true);
    } finally {
      set(false);
    }
  }
  return (
    <>
      <Button
        label={busy ? 'Leyendo modelo…' : 'Buscar elementos IFC'}
        disabled={busy}
        onPress={read}
      />
      {error && (
        <AppText tone="danger">
          No pudimos identificar elementos. Admite archivos STEP de hasta 4 MB y 5000 elementos
          reconocidos. Puedes guardar el original.
        </AppText>
      )}
      {index && (
        <Sheet title={index.schema} close={() => show(undefined)}>
          <Elements index={index} />
        </Sheet>
      )}
    </>
  );
}
