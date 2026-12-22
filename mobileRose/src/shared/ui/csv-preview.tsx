import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { readCsv } from '@rose/plan-review/csv';
import { originalBytes } from '@/shared/workspace/storage';
import { useTheme } from '@/shared/theme/theme-provider';
import { Button } from './button';
import { Sheet } from './picker';
import { Input } from './input';
import { AppText } from './text';
import { usePage } from './pages';
type Table = ReturnType<typeof readCsv>;
function column(n: number) {
  let code = '';
  while (n > 0) {
    n--;
    code = String.fromCharCode(65 + (n % 26)) + code;
    n = Math.floor(n / 26);
  }
  return code;
}
function tableRows(table: Table) {
  const rows = new Map<number, Map<number, string>>();
  const columns = new Set<number>();
  for (const { row, col, value } of table.cells) {
    const cells = rows.get(row) ?? new Map<number, string>();
    cells.set(col, value);
    columns.add(col);
    rows.set(row, cells);
  }
  return { rows: [...rows], columns: [...columns].sort((a, b) => a - b) };
}
function Grid({ table }: { table: Table }) {
  const { colors } = useTheme();
  const { rows, columns } = useMemo(() => tableRows(table), [table]);
  const page = usePage(rows, 'rows', true);
  const [offset, move] = useState(0);
  const visible = columns.slice(offset, offset + 6);
  return (
    <>
      {page.controls}
      {columns.length > 6 && (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Button
            label="← Columnas"
            variant="secondary"
            disabled={!offset}
            onPress={() => move(offset - 6)}
          />
          <Button
            label="Columnas →"
            variant="secondary"
            disabled={offset + 6 >= columns.length}
            onPress={() => move(offset + 6)}
          />
        </View>
      )}
      <ScrollView horizontal key={offset} showsHorizontalScrollIndicator>
        <View>
          <View style={{ flexDirection: 'row', backgroundColor: colors.raised }}>
            <AppText variant="mono" style={{ width: 60, padding: 10 }}>
              #
            </AppText>
            {visible.map((n) => (
              <AppText key={n} variant="mono" style={{ width: 130, padding: 10 }}>
                {column(n)}
              </AppText>
            ))}
          </View>
          {page.items.map(([n, cells]) => (
            <View
              key={n}
              style={{ flexDirection: 'row', borderBottomWidth: 1, borderColor: colors.line }}
            >
              <AppText variant="mono" tone="muted" style={{ width: 60, padding: 10 }}>
                {n}
              </AppText>
              {visible.map((c) => (
                <AppText
                  key={c}
                  selectable
                  accessibilityLabel={column(c) + n + ' ' + (cells.get(c) ?? 'Vacía')}
                  style={{ width: 130, padding: 10, borderLeftWidth: 1, borderColor: colors.line }}
                >
                  {cells.get(c)}
                </AppText>
              ))}
            </View>
          ))}
        </View>
      </ScrollView>
    </>
  );
}
function Values({ table }: { table: Table }) {
  const { colors } = useTheme();
  const [query, set] = useState('');
  const term = query.trim().toLowerCase();
  const values = useMemo(
    () => table.cells.filter((c) => c.value.toLowerCase().includes(term)),
    [table, term],
  );
  const page = usePage(values, term, true);
  return (
    <>
      <Input label="Buscar en la tabla" onChangeText={set} autoCorrect={false} />
      <AppText tone="muted" accessibilityLiveRegion="polite">
        {values.length} de {table.cells.length} celdas con valor · {table.separator}
      </AppText>
      {!term ? (
        <Grid table={table} />
      ) : (
        <>
          {page.controls}
          {!values.length && <AppText>Sin coincidencias. Prueba otro valor.</AppText>}
          {page.items.map(({ row, col, value }) => (
            <View
              key={row + ':' + col}
              style={{
                flexDirection: 'row',
                alignItems: 'flex-start',
                gap: 12,
                padding: 12,
                borderRadius: 8,
                backgroundColor: row % 2 ? colors.raised : colors.canvas,
              }}
            >
              <AppText variant="mono" tone="primary" style={{ minWidth: 54 }}>
                {column(col)}
                {row}
              </AppText>
              <AppText selectable style={{ flex: 1 }}>
                {value}
              </AppText>
            </View>
          ))}
        </>
      )}
    </>
  );
}
export function CsvPreview({ uri, label }: { uri: string; label: string }) {
  const [table, show] = useState<Table>();
  const [busy, set] = useState(false);
  const [error, tell] = useState('');
  async function open() {
    set(true);
    tell('');
    try {
      show(readCsv(await originalBytes(uri)));
    } catch {
      tell(
        'No se pudo leer la tabla. Revisa el formato UTF-8 y las comillas. Se admiten hasta 4 MB y 100 000 valores.',
      );
    } finally {
      set(false);
    }
  }
  return (
    <>
      <Button label={busy ? 'Leyendo tabla…' : 'Consultar tabla'} disabled={busy} onPress={open} />
      {!!error && (
        <AppText tone="danger" accessibilityRole="alert">
          {error}
        </AppText>
      )}
      {table && (
        <Sheet fullHeight title={label} close={() => show(undefined)}>
          <Values table={table} />
        </Sheet>
      )}
    </>
  );
}
