import { useState } from 'react';
import { fields, keys, type Shift } from '@/shared/workspace/shift';
import { Stack } from '@/shared/ui/screen';
import { Button } from '@/shared/ui/button';
import { Sheet } from '@/shared/ui/picker';
import { Input } from '@/shared/ui/input';
import { AppText } from '@/shared/ui/text';
import { Choices } from '@/shared/ui/section';
export function ShiftDetails({ value = {}, edit }: { value?: Shift; edit: (s: Shift) => void }) {
  const [open, set] = useState(false);
  const count = keys.filter((k) => value[k]?.trim()).length;
  return (
    <Stack>
      <Button
        label={'Datos de jornada' + (count ? ' · ' + count : '')}
        variant="secondary"
        onPress={() => set(true)}
      />
      {open && (
        <Sheet title="Datos de jornada" close={() => set(false)}>
          <AppText tone="muted">Opcional · Se guarda con este registro.</AppText>
          <AppText variant="label">Turno</AppText>
          <Choices
            options={['Mañana', 'Tarde', 'Noche']}
            value={value.shift ?? ''}
            select={(shift) => edit({ ...value, shift: shift === value.shift ? '' : shift })}
          />
          {keys
            .filter((k) => k !== 'shift')
            .map((k) => (
              <Input
                key={k}
                label={fields[k]}
                value={value[k] ?? ''}
                maxLength={180}
                onChangeText={(text) => edit({ ...value, [k]: text })}
              />
            ))}
        </Sheet>
      )}
    </Stack>
  );
}
