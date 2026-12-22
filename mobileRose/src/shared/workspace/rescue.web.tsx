import { useState } from 'react';
import { Button } from '@/shared/ui/button';
import { AppText } from '@/shared/ui/text';
import type { Workspace } from './model';

export function Rescue({ state }: { state: Workspace }) {
  const [copy, setCopy] = useState<Workspace>();
  const [failed, setFailed] = useState(false);
  function download() {
    try {
      const blob = new Blob([JSON.stringify(state)], { type: 'application/json' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = 'duspine-rescate-' + Date.now() + '.json';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
      setCopy(state);
    } catch {
      setFailed(true);
    }
  }
  return (
    <>
      <Button variant="secondary" label="Descargar copia sin adjuntos" onPress={download} />
      {failed && (
        <AppText tone="danger">No se pudo descargar. Mantén esta pestaña abierta.</AppText>
      )}
      {copy === state && (
        <>
          <AppText>
            Comprueba la descarga. Recargar descartará los cambios en memoria y abrirá la última
            versión guardada.
          </AppText>
          <Button label="Ya tengo la copia · Recargar" onPress={() => window.location.reload()} />
        </>
      )}
    </>
  );
}
