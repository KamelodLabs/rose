import { View } from 'react-native';
import { useTheme } from '@/shared/theme/theme-provider';
import { AppText } from './text';

export type ProgressTone = 'primary' | 'accent' | 'danger' | 'success';

const fill = {
  primary: 'chartPhysical',
  accent: 'chartFinancial',
  danger: 'danger',
  success: 'success',
} as const;

type ProgressProps = {
  label: string;
  value: number;
  tone?: ProgressTone;
  showValue?: boolean;
};

export function Progress({ label, value, tone = 'primary', showValue = true }: ProgressProps) {
  const theme = useTheme();
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped), text: `${clamped}%` }}
      style={{ gap: 6 }}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
        <AppText variant="small" tone="muted">
          {label}
        </AppText>
        {showValue ? (
          <AppText variant="mono" tone="muted">
            {clamped}%
          </AppText>
        ) : null}
      </View>
      <View
        style={{
          height: 7,
          borderRadius: 999,
          backgroundColor: theme.colors.inset,
          overflow: 'hidden',
        }}
      >
        <View
          style={{
            width: `${clamped}%`,
            height: '100%',
            borderRadius: 999,
            backgroundColor: theme.colors[fill[tone]],
          }}
        />
      </View>
    </View>
  );
}
