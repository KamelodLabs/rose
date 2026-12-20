import { Pressable, View } from 'react-native';
import type { ReactNode } from 'react';
import { useTheme } from '@/shared/theme/theme-provider';
import { AppText } from './text';
import { Icon, type IconName } from './icon';

export const section = {
  index: '#102b35',
  signal: '#76e7cb',
  secondary: '#9ebac0',
  divider: '#30505b',
  paper: '#f3fbfc',
} as const;

export function Wave({ color = section.signal }: { color?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
      {[6, 15, 23, 13, 7].map((h) => (
        <View key={h} style={{ height: h, width: 3, borderRadius: 2, backgroundColor: color }} />
      ))}
    </View>
  );
}
export function Mast({
  title,
  subtitle,
  action,
  children,
}: {
  title: string;
  subtitle: string;
  action?: ReactNode;
  children?: ReactNode;
}) {
  const { layout } = useTheme();
  return (
    <View
      style={{
        marginHorizontal: -layout.screenPadding,
        marginTop: -16,
        paddingHorizontal: 20,
        paddingBottom: 20,
        paddingTop: 14,
        gap: 16,
        backgroundColor: section.index,
      }}
    >
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
        <Icon name="slab" size={32} color={section.signal} />
        <View style={{ flex: 1, gap: 2 }}>
          <AppText variant="label" style={{ color: section.secondary, letterSpacing: 1 }}>
            {subtitle}
          </AppText>
          <AppText accessibilityRole="header" variant="title" style={{ color: section.paper }}>
            {title}
          </AppText>
        </View>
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
        backgroundColor: colors.inset,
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
