import { useState } from 'react';
import { Share, TextInput } from 'react-native';
import { Button } from '@/shared/ui/button';
import { AppText } from '@/shared/ui/text';
import { Stack } from '@/shared/ui/screen';
import { useTheme } from '@/shared/theme/theme-provider';
import { useWorkspace } from '@/shared/workspace/provider';
import { handoff, visits } from '@/shared/workspace/handoff';

export function Handoff() {
  const { project } = useWorkspace();
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState(false);
  const message = open ? handoff(project) : '';
  return (
    <Stack>
      <Button
        label={open ? 'Cerrar exportación' : 'Exportar obra para web'}
        variant="secondary"
        onPress={() => setOpen(!open)}
      />
      {open && (
        <>
          <AppText>
            Selecciona y copia el JSON. Incluye reportes y visitas, pero no los archivos.
          </AppText>
          <TextInput
            accessibilityLabel="Datos de la obra"
            editable={false}
            selectTextOnFocus
            multiline
            value={message}
            style={{ height: 155, color: colors.ink, backgroundColor: colors.surface, padding: 12 }}
          />
          <Button
            label="Compartir JSON"
            onPress={() => Share.share({ message }).catch(() => setError(true))}
          />
          {error && <AppText>Usa la selección de texto para copiar la obra.</AppText>}
        </>
      )}
      {visits(project).map((v) => (
        <Stack key={v.date}>
          <AppText variant="heading">Visita · {v.title}</AppText>
          <AppText tone="muted">{new Date(v.date).toLocaleString('es-MX')}</AppText>
          <AppText>{v.note}</AppText>
        </Stack>
      ))}
    </Stack>
  );
}
