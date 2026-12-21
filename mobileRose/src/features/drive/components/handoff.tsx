import { Sheet } from '@/shared/ui/picker';
import { useMemo, useState } from 'react';
import { Input } from '@/shared/ui/input';
import { Share, TextInput, View } from 'react-native';
import { Button } from '@/shared/ui/button';
import { AppText } from '@/shared/ui/text';
import { Stack } from '@/shared/ui/screen';
import { useTheme } from '@/shared/theme/theme-provider';
import { useWorkspace } from '@/shared/workspace/provider';
import { transferParts } from '@/shared/workspace/handoff';

export function Handoff() {
  const [open, show] = useState(false);
  return (
    <Stack>
      <Button label="Exportar bitácora" variant="secondary" onPress={() => show(true)} />
      {open && (
        <Sheet title="Exportar bitácora" close={() => show(false)}>
          <ExportReview />
        </Sheet>
      )}
    </Stack>
  );
}
function Jump({ count, go }: { count: number; go: (n: number) => void }) {
  const [value, set] = useState('');
  const n = Number(value);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
      <Input
        label={'Ir a la parte (1–' + count + ')'}
        value={value}
        onChangeText={set}
        keyboardType="number-pad"
      />
      <Button
        label="Ir"
        variant="secondary"
        disabled={!Number.isInteger(n) || n < 1 || n > count}
        onPress={() => {
          go(n - 1);
          set('');
        }}
      />
    </View>
  );
}
function ExportReview() {
  const { project } = useWorkspace();
  const { colors } = useTheme();
  const [snapshot] = useState(project);
  const parts = useMemo(() => transferParts(snapshot), [snapshot]);
  const [index, move] = useState(0);
  const [copy, show] = useState(false);
  const [error, warn] = useState(false);
  const part = parts[index];
  if (!part) return <AppText>La obra aún no tiene registros para exportar.</AppText>;
  function go(next: number) {
    warn(false);
    show(false);
    move(next);
  }
  const large = part.message.length > 120000;
  return (
    <Stack>
      <AppText variant="heading">{snapshot.name}</AppText>
      <AppText>
        Esta copia sirve para importar registros en una bitácora local de Duspine web. Las obras
        vinculadas se actualizan automáticamente.
      </AppText>
      <AppText tone="muted">
        Incluye nombres, notas y referencias a archivos. Los adjuntos, las aprobaciones y el
        historial de Dosp quedan fuera de la copia.
      </AppText>
      {parts.length > 1 && (
        <>
          <AppText variant="heading">
            Parte {index + 1} de {parts.length}
          </AppText>
          <AppText>
            Importa cada parte por separado. Registros {part.start}–{part.end} de{' '}
            {parts.at(-1)!.end}.
          </AppText>
          <Jump count={parts.length} go={go} />
          <Button
            label="Parte anterior"
            variant="secondary"
            disabled={index === 0}
            onPress={() => go(index - 1)}
          />
          <Button
            label="Parte siguiente"
            variant="secondary"
            disabled={index + 1 === parts.length}
            onPress={() => go(index + 1)}
          />
        </>
      )}
      <AppText>
        Actividades · {part.tasks}
        {'\n'}Reportes · {part.reports}
        {'\n'}Visitas · {part.visits}
      </AppText>
      {part.message.length > 2000000 ? (
        <AppText tone="danger">
          Este registro excede el límite de importación web. Reduce su contenido antes de
          exportarlo.
        </AppText>
      ) : (
        <>
          {!large && (
            <Button
              label="Compartir copia"
              onPress={() => Share.share({ message: part.message }).catch(() => warn(true))}
            />
          )}
          {error && (
            <AppText tone="danger">
              No se abrió el menú. Puedes copiar el contenido manualmente.
            </AppText>
          )}
          <Button
            variant="secondary"
            label={copy ? 'Ocultar contenido' : 'Ver contenido para copiar'}
            onPress={() => show(!copy)}
          />
          {copy && (
            <TextInput
              key={index}
              accessibilityLabel="Datos de la obra"
              editable={false}
              selectTextOnFocus
              multiline
              value={part.message}
              style={{
                height: 155,
                color: colors.ink,
                backgroundColor: colors.surface,
                padding: 12,
              }}
            />
          )}
        </>
      )}
    </Stack>
  );
}
