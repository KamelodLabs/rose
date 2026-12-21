import { useState } from 'react';
import { relocation, moveLabel, toggleFiles } from '@rose/plan-review/filing';
import type { Indexed } from '@/shared/workspace/library';
import { update, type Attachment } from '@/shared/workspace/model';
import { useWorkspace } from '@/shared/workspace/provider';
import { Button } from '@/shared/ui/button';
import { AppText } from '@/shared/ui/text';
import { usePage } from '@/shared/ui/pages';
import { Input } from '@/shared/ui/input';
import { Row } from '@/shared/ui/section';
import { Sheet } from '@/shared/ui/picker';

function Selection({
  items,
  close,
}: {
  items: Indexed[];
  close: (s: string, folder?: string) => void;
}) {
  const { project, commit } = useWorkspace();
  const [selected, set] = useState(new Set<Attachment>());
  const [target, write] = useState('');
  const plan = relocation(project, selected, target);
  const page = usePage(items, String(items.length), true);
  function apply() {
    const changes = plan.apply();
    let changed = false;
    const saved = commit((s) => {
      if (s.projects[s.active] !== project || s.actor !== undefined) return s;
      changed = true;
      return update(s, changes);
    });
    if (!changed) {
      close('La obra cambió. Revisa la selección.');
      return;
    }
    close(
      saved
        ? 'Archivos movidos · ' + plan.count + ' · ' + (plan.folder || 'General')
        : 'No se confirmó el guardado. Revisa la obra.',
      saved ? plan.folder : undefined,
    );
  }
  return (
    <Sheet
      fullHeight
      title={'Mover · ' + selected.size + ' seleccionados'}
      closeLabel="Cancelar"
      close={() => close('')}
    >
      <AppText tone="muted">
        Incluye todas las versiones. Los adjuntos siguen vinculados a sus partes.
      </AppText>
      <Input
        label="Carpeta de destino"
        placeholder="Raíz de Drive"
        value={target}
        onChangeText={write}
        maxLength={80}
      />
      {!!plan.error && <AppText tone="danger">{plan.error}</AppText>}
      <Button
        disabled={!!plan.error || !plan.count}
        label={moveLabel(plan.count, plan.folder)}
        onPress={apply}
      />
      {page.controls}
      <Button
        variant="quiet"
        label={
          page.items.every((i) => selected.has(i.file))
            ? 'Quitar selección de la página'
            : 'Seleccionar página · ' + page.items.length
        }
        onPress={() =>
          set(
            toggleFiles(
              selected,
              page.items.map((i) => i.file),
            ),
          )
        }
      />
      {page.items.map(({ file, report }) => (
        <Row
          key={file.uri}
          label={file.name}
          detail={(file.folder || 'Raíz') + ' · ' + (report?.title || 'v' + (file.version ?? 1))}
          selected={selected.has(file)}
          icon="file-text"
          onPress={() => set(toggleFiles(selected, [file]))}
        />
      ))}
    </Sheet>
  );
}
export function MoveFiles({ items, go }: { items: Indexed[]; go: (folder: string) => void }) {
  const { state } = useWorkspace();
  const [open, show] = useState(false);
  const [message, tell] = useState('');
  if (state.actor !== undefined) return null;
  return (
    <>
      {!!items.length && (
        <Button variant="quiet" label="Mover archivos" onPress={() => show(true)} />
      )}
      {!!message && <AppText accessibilityLiveRegion="polite">{message}</AppText>}
      {open && (
        <Selection
          items={items}
          close={(value, folder) => {
            if (folder !== undefined) go(folder);
            tell(value);
            show(false);
          }}
        />
      )}
    </>
  );
}
