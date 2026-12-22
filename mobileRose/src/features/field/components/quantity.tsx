import { useState } from 'react';
import { useWorkspace } from '@/shared/workspace/provider';
import { Input } from '@/shared/ui/input';
import { Choices, Row } from '@/shared/ui/section';
import { AppText } from '@/shared/ui/text';
import { Button } from '@/shared/ui/button';
import { Sheet } from '@/shared/ui/picker';
import { sameTask, type Task } from '@/shared/workspace/model';

export function Quantity({ edit }: { edit: (change: Partial<Task>) => void }) {
  const { task, project } = useWorkspace();
  const [open, set] = useState(false);
  const [custom, write] = useState('');
  const units = ['m²', 'm³', 'm', 'kg', 'pza'];
  const recent = project.reports.find(
    (r) => sameTask(r, task) && (!r.mode || r.mode === 'Avance'),
  )?.unit;
  const list = [...new Set([recent, ...units, task.unit].filter((v): v is string => !!v))];
  function pick(unit: string) {
    if (unit === 'Más') set(true);
    else {
      edit({ unit });
      set(false);
    }
  }
  return (
    <>
      <Input
        label="Cantidad"
        placeholder="0"
        maxLength={13}
        keyboardType="decimal-pad"
        value={task.quantity}
        onChangeText={(quantity) => edit({ quantity })}
      />
      <AppText variant="label">Unidad</AppText>
      <Choices options={[...list, 'Más']} value={task.unit} select={pick} />
      {open && (
        <Sheet title="Unidades" close={() => set(false)}>
          {['t', 'l', 'km', 'h', 'jornada', 'lote', '%'].map((label) => (
            <Row key={label} label={label} onPress={() => pick(label)} />
          ))}
          <Input label="Otra unidad" value={custom} onChangeText={write} maxLength={12} />
          <Button
            label="Usar unidad"
            onPress={() => pick(custom.trim())}
            disabled={!custom.trim() || custom.trim() === 'Más'}
          />
        </Sheet>
      )}
    </>
  );
}
