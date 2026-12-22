import { useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, View, KeyboardAvoidingView, Platform } from 'react-native';
import { useTheme } from '@/shared/theme/theme-provider';
import { isDate, today, nextDate } from '@/shared/workspace/agent';
import { Row, dateLabel } from './section';
import { AppText } from './text';
import { Button } from './button';
import { Reveal } from './reveal';

export function Sheet({
  title,
  virtualized = false,
  fullHeight = false,
  closeLabel = 'Listo',
  close,
  children,
}: {
  title: string;
  virtualized?: boolean;
  fullHeight?: boolean;
  closeLabel?: string;
  close: () => void;
  children: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <Modal transparent onRequestClose={close}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'web' ? undefined : 'padding'}
        style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: '#00000066' }}
      >
        <Pressable
          accessibilityLabel="Cerrar panel"
          accessibilityRole="button"
          onPress={close}
          style={{ flex: 1 }}
        />
        <View
          accessibilityViewIsModal
          style={{
            maxHeight: '90%',
            height: virtualized || fullHeight ? '90%' : undefined,
            width: '100%',
            maxWidth: 620,
            alignSelf: 'center',
            backgroundColor: colors.surface,
            borderTopLeftRadius: 20,
            borderTopRightRadius: 20,
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              padding: 14,
              borderBottomWidth: 1,
              borderBottomColor: colors.line,
            }}
          >
            <AppText accessibilityRole="header" variant="title" style={{ flex: 1 }}>
              {title}
            </AppText>
            <Button variant="quiet" label={closeLabel} onPress={close} />
          </View>
          {virtualized ? (
            <View style={{ flex: 1, padding: 16, gap: 10 }}>{children}</View>
          ) : (
            <ScrollView
              keyboardShouldPersistTaps="handled"
              automaticallyAdjustKeyboardInsets
              contentContainerStyle={{ padding: 16, paddingBottom: 48 }}
            >
              <Reveal>
                <View style={{ gap: 14 }}>{children}</View>
              </Reveal>
            </ScrollView>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

type Picker = { value: string; onChange: (v: string) => void; label: string; optional?: boolean };
export function DayPicker({ value, onChange, label, optional }: Picker) {
  const [open, set] = useState(false);
  const [month, move] = useState(new Date());
  function pick(d: string) {
    onChange(d);
    set(false);
  }
  const y = month.getFullYear(),
    m = month.getMonth();
  const start = (new Date(y, m, 1).getDay() + 6) % 7;
  const total = new Date(y, m + 1, 0).getDate();
  const { colors } = useTheme();
  return (
    <>
      <Row
        label={label}
        name={label}
        detail={isDate(value) ? dateLabel(value) : 'Elegir fecha'}
        icon="clock"
        onPress={() => {
          move(isDate(value) ? new Date(value + 'T12:00:00') : new Date());
          set(true);
        }}
      />
      {open && (
        <Sheet title={label} close={() => set(false)}>
          <View
            style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}
          >
            <Button label="Anterior" variant="quiet" onPress={() => move(new Date(y, m - 1, 1))} />
            <AppText variant="heading" style={{ flexShrink: 1, textAlign: 'center' }}>
              {month.toLocaleDateString('es', { month: 'long', year: 'numeric' })}
            </AppText>
            <Button label="Siguiente" variant="quiet" onPress={() => move(new Date(y, m + 1, 1))} />
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((d) => (
              <AppText key={d} variant="label" style={{ width: '14.28%', textAlign: 'center' }}>
                {d}
              </AppText>
            ))}
            {Array.from({ length: start + total }, (_, i) => {
              const day = i + 1 - start;
              if (day < 1) return <View key={i} style={{ width: '14.28%' }} />;
              const iso = [y, String(m + 1).padStart(2, '0'), String(day).padStart(2, '0')].join(
                '-',
              );
              return (
                <Pressable
                  key={iso}
                  accessibilityLabel={dateLabel(iso)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: iso === value }}
                  onPress={() => pick(iso)}
                  style={{
                    width: '14.28%',
                    minHeight: 46,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: 10,
                    backgroundColor:
                      iso === value
                        ? colors.primary
                        : iso === today()
                          ? colors.context
                          : 'transparent',
                  }}
                >
                  <AppText tone={iso === value ? 'onPrimary' : 'ink'}>{day}</AppText>
                </Pressable>
              );
            })}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            <Button label="Hoy" variant="quiet" onPress={() => pick(today())} />
            <Button label="Mañana" variant="quiet" onPress={() => pick(nextDate(today(), 1))} />
            {optional && <Button variant="quiet" label="Quitar fecha" onPress={() => pick('')} />}
          </View>
        </Sheet>
      )}
    </>
  );
}
