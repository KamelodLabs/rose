import { useState } from 'react';
import { View } from 'react-native';
import { Button } from './button';
import { AppText } from './text';
const size = 24;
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
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Button
            variant="secondary"
            disabled={!offset}
            label="Anterior"
            onPress={() => move({ key, offset: offset - size })}
          />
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
