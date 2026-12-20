import { Sheet } from '@/shared/ui/picker';
import { useState } from 'react';
import { Share, TextInput } from 'react-native';
import { Button } from '@/shared/ui/button';
import { AppText } from '@/shared/ui/text';
import { Stack } from '@/shared/ui/screen';
import { useTheme } from '@/shared/theme/theme-provider';
import { useWorkspace } from '@/shared/workspace/provider';
import { handoff } from '@/shared/workspace/handoff';

export function Handoff() {
  const { project } = useWorkspace();
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState(false);
  const message = open ? handoff(project) : '';
  return (
    <Stack>
      <Button label="Transferir obra" variant="secondary" onPress={() => setOpen(!open)} />
      {open && (
        <Sheet title="Transferir obra" close={() => setOpen(false)}>
          <AppText>
            Comparte el paquete o copia su contenido para importarlo en Duspine web. Incluye tareas,
            reportes y visitas, sin los archivos adjuntos.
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
            label="Compartir paquete"
            onPress={() => Share.share({ message }).catch(() => setError(true))}
          />
          {error && <AppText>Usa la selección de texto para copiar la obra.</AppText>}
        </Sheet>
      )}
    </Stack>
  );
}
