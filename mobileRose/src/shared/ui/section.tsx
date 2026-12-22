import { useFocusEffect } from 'expo-router';
import { useCallback, useRef } from 'react';
import { AccessibilityInfo, Pressable, View } from 'react-native';
import type { ComponentRef, ReactNode } from 'react';
import { useTheme } from '@/shared/theme/theme-provider';
import { AppText } from './text';
import { Icon, type IconName } from './icon';

function Destination({ label, children }: { label: string; children: ReactNode }) {
  const ref = useRef<ComponentRef<typeof View>>(null);
  useFocusEffect(
    useCallback(() => {
      let live = true;
      let timer: ReturnType<typeof setTimeout>;
      void AccessibilityInfo.isScreenReaderEnabled()
        .then((enabled) => {
          if (!live || !enabled) return;
          // Let the tab transition finish before moving focus away from the previous route.
          timer = setTimeout(() => {
            if (!live || !ref.current) return;
            ref.current.focus();
            AccessibilityInfo.sendAccessibilityEvent(ref.current, 'focus');
          }, 250);
        })
        .catch(() => {});
      return () => {
        live = false;
        clearTimeout(timer);
      };
    }, []),
  );
  return (
    <View
      ref={ref}
      focusable
      accessible
      accessibilityRole="header"
      accessibilityLabel={label}
      style={{ flex: 1 }}
    >
      {children}
    </View>
  );
}

export function Mast({
  destination = false,
  title,
  subtitle,
  action,
  children,
}: {
  destination?: boolean;
  title: string;
  subtitle: string;
  action?: ReactNode;
  children?: ReactNode;
}) {
  const { layout, colors } = useTheme();
  const heading = (
    <View style={{ gap: 2 }}>
      <AppText variant="label" style={{ color: colors.muted, letterSpacing: 1 }}>
        {subtitle}
      </AppText>
      <AppText accessibilityRole="header" variant="display" style={{ color: colors.ink }}>
        {title}
      </AppText>
    </View>
  );
  return (
    <View
      style={{
        marginHorizontal: -layout.screenPadding,
        marginTop: -16,
        paddingHorizontal: 20,
        paddingBottom: 20,
        paddingTop: 14,
        gap: 16,
        backgroundColor: colors.canvas,
        borderBottomWidth: 1,
        borderBottomColor: colors.line,
      }}
    >
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
        {!action && <Icon name="slab" size={30} color={colors.focus} />}
        {destination ? (
          <Destination label={title + ' · ' + subtitle}>{heading}</Destination>
        ) : (
          <View style={{ flex: 1 }}>{heading}</View>
        )}
        {action}
      </View>
      {children}
    </View>
  );
}

type RowProps = {
  label: string;
  detail?: string;
  onPress: () => void;
  selected?: boolean;
  icon?: IconName;
  end?: ReactNode;
  alert?: boolean;
  name?: string;
};
export function Row({ label, detail, onPress, selected, icon, end, alert, name }: RowProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name ?? [label, detail].filter(Boolean).join(', ')}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 52,
        paddingHorizontal: 8,
        paddingVertical: 12,
        flexDirection: 'row',
        gap: 12,
        alignItems: 'center',
        backgroundColor: pressed || selected ? colors.context : 'transparent',
        borderBottomColor: colors.line,
        borderBottomWidth: 1,
      })}
    >
      {icon && <Icon color={alert ? colors.danger : colors.onContext} name={icon} />}
      <View style={{ flex: 1, gap: 3 }}>
        <AppText variant="heading">{label}</AppText>
        {!!detail && (
          <AppText variant="small" tone={alert ? 'danger' : 'muted'}>
            {detail}
          </AppText>
        )}
      </View>
      {end ?? (
        <Icon name={selected ? 'circle-check' : 'arrow-right'} color={colors.onContext} size={16} />
      )}
    </Pressable>
  );
}

export function Choices({
  options,
  value,
  select,
}: {
  options: string[];
  value: string;
  select: (v: string) => void;
}) {
  const { colors, radii } = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 4,
        padding: 3,
        backgroundColor: colors.raised,
        borderRadius: radii.control,
      }}
    >
      {options.map((o) => (
        <Pressable
          key={o}
          accessibilityRole="button"
          accessibilityState={{ selected: o === value }}
          onPress={() => select(o)}
          style={({ pressed }) => ({
            flexGrow: 1,
            borderRadius: 8,
            paddingHorizontal: 10,
            minHeight: 44,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: o === value || pressed ? colors.surface : 'transparent',
            borderWidth: 1,
            borderColor: o === value ? colors.line : 'transparent',
            boxShadow: o === value ? '0 1px 3px rgba(0,0,0,.10)' : undefined,
          })}
        >
          <AppText variant="label" tone={o === value ? 'primary' : 'muted'}>
            {o}
          </AppText>
        </Pressable>
      ))}
    </View>
  );
}

export function dateLabel(value: string) {
  if (!value) return 'Sin fecha';
  const d = new Date(value.length === 10 ? value + 'T12:00:00' : value);
  return Number.isNaN(d.valueOf())
    ? 'Revisar fecha'
    : d.toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' });
}
