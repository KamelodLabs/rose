import { CsvPreview } from './csv-preview';
import { IfcPreview } from './ifc-preview';
import { PlanPreview } from './plan-preview';
import { technical } from '@/shared/workspace/formats';
import { useEffect, useState } from 'react';
import { Image } from 'react-native';
import { Button } from '@/shared/ui/button';
import { AppText } from '@/shared/ui/text';
import { Stack } from '@/shared/ui/screen';
import type { Attachment } from '@/shared/workspace/model';
import { preview, release, saveCopy } from '@/shared/workspace/storage';
export function Document({ file, label = file.name }: { file: Attachment; label?: string }) {
  const [error, setError] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  useEffect(
    () => () => {
      if (open) release(open);
    },
    [open],
  );
  async function view() {
    setError(false);
    if (open) {
      setOpen(null);
      return;
    }
    try {
      setOpen(await preview(file));
    } catch {
      setError(true);
    }
  }
  if (technical(file.name)) return <Original file={file} label={label} />;
  return (
    <Stack>
      <Button
        icon={file.image ? 'image' : 'file-text'}
        variant="secondary"
        label={label}
        onPress={view}
      />
      {open && (
        <Image
          accessibilityLabel={label}
          source={{ uri: open }}
          resizeMode="contain"
          style={{ height: 240, width: '100%' }}
          onError={() => setError(true)}
        />
      )}
      {error && <AppText tone="danger">Archivo no disponible o sin visor compatible.</AppText>}
    </Stack>
  );
}

function description(format: string, plan: boolean) {
  if (format === 'ifc') return 'Consulta local por elemento.';
  if (format === 'csv') return 'Consulta por fila y columna.';
  if (plan) return 'Lectura local, sin modificar el plan.';
  if (format === 'mpp') return 'Para ver las actividades, guarda una copia XML desde Project.';
  return 'Sin vista previa en este dispositivo.';
}
function Original({ file, label }: { file: Attachment; label: string }) {
  const format = technical(file.name);
  const plan = ['xml', 'xer'].includes(format);
  const [message, tell] = useState('');
  const [saving, set] = useState(false);
  async function save() {
    set(true);
    tell('');
    try {
      tell(await saveCopy(file));
    } catch {
      tell('No se confirmó la copia. El original sigue en Drive.');
    } finally {
      set(false);
    }
  }
  return (
    <Stack>
      <AppText variant="heading">{label}</AppText>
      <AppText tone="muted">
        Original {format.toUpperCase()} · {description(format, plan)}
      </AppText>
      {format === 'ifc' && <IfcPreview key={file.uri} uri={file.uri} />}
      {format === 'csv' && <CsvPreview key={file.uri} uri={file.uri} label={label} />}
      {plan && <PlanPreview uri={file.uri} format={format} />}
      <Button
        variant="secondary"
        label={saving ? 'Guardando…' : 'Guardar una copia'}
        disabled={saving}
        onPress={save}
      />
      {!!message && <AppText accessibilityLiveRegion="polite">{message}</AppText>}
    </Stack>
  );
}
