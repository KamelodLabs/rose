import { useState } from 'react';
import { View } from 'react-native';
import { Button } from './button';
import { AppText } from './text';
import { Sheet } from './picker';
import { Input } from './input';

const size = 24;

function Jump({
  offset,
  count,
  go,
}: {
  offset: number;
  count: number;
  go: (offset: number) => void;
}) {
  const [value, set] = useState<string>();
  const pages = Math.ceil(count / size);
  const current = offset / size + 1;
  const target = Number(value);
  const valid = /^\d+$/.test(value ?? '') && target > 0 && target <= pages;
  const first = (target - 1) * size;
  function close() {
    set(undefined);
  }
  function visit(index: number) {
    close();
    go(index);
  }
  function submit() {
    if (valid) visit(first);
  }
  return (
    <>
      <Button
        variant="quiet"
        label={'Pág. ' + current + ' / ' + pages}
        accessibilityHint="Ir a otra página"
        style={{ paddingHorizontal: 6 }}
        onPress={() => set(String(current))}
      />
      {value !== undefined && (
        <Sheet title="Ir a página" closeLabel="Cancelar" close={close}>
          <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap' }}>
            <Button
              variant="secondary"
              label="Primera"
              disabled={current === 1}
              onPress={() => visit(0)}
            />
            <Button
              variant="secondary"
              label="Última"
              disabled={current === pages}
              onPress={() => visit((pages - 1) * size)}
            />
          </View>
          <Input
            label={'Página del 1 al ' + pages}
            selectTextOnFocus
            keyboardType="number-pad"
            returnKeyType="go"
            value={value}
            onChangeText={set}
            onSubmitEditing={submit}
          />
          <AppText accessibilityLiveRegion="polite" tone={valid ? 'muted' : 'danger'}>
            {valid
              ? first + 1 + '–' + Math.min(first + size, count) + ' de ' + count
              : 'Escribe un número entero entre 1 y ' + pages + '.'}
          </AppText>
          <Button label="Ir" disabled={!valid} onPress={submit} />
        </Sheet>
      )}
    </>
  );
}

export function usePage<T>(items: T[], key: string, compact = false) {
  const [cursor, move] = useState({ key, offset: 0 });
  const last = Math.max(0, Math.floor((items.length - 1) / size) * size);
  const offset = cursor.key === key ? Math.min(last, cursor.offset) : 0;
  return {
    items: items.slice(offset, offset + size),
    controls: last > 0 && (
      <View
        style={{
          gap: 6,
          flexDirection: compact ? 'row' : 'column',
          alignItems: compact ? 'center' : 'stretch',
          flexWrap: compact ? 'wrap' : 'nowrap',
        }}
      >
        <AppText tone="muted" accessibilityLiveRegion="polite">
          {offset + 1}–{Math.min(offset + size, items.length)} de {items.length}
        </AppText>
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <Button
            variant="secondary"
            disabled={!offset}
            label="Anterior"
            onPress={() => move({ key, offset: offset - size })}
          />
          {last > size && (
            <Jump
              key={key}
              offset={offset}
              count={items.length}
              go={(offset) => move({ key, offset })}
            />
          )}
          <Button
            variant="secondary"
            disabled={offset === last}
            label="Siguiente"
            onPress={() => move({ key, offset: offset + size })}
          />
        </View>
      </View>
    ),
  };
}
