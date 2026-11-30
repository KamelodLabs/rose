import { View, type ViewProps } from 'react-native';
import { useTheme } from '@/shared/theme/theme-provider';
import { tint } from '@/shared/theme/theme';

export type CardTone = 'surface' | 'raised' | 'soft' | 'accent' | 'danger';

const toneColors = {
  soft: ['onContext', 'context'],
  accent: ['chartFinancial', 'context'],
  danger: ['danger', 'dangerBg'],
} as const;

export function Card({
  tone = 'surface',
  style,
  children,
  ...rest
}: ViewProps & { tone?: CardTone }) {
  const theme = useTheme();
  const base = {
    borderRadius: theme.radii.container,
    borderWidth: 1,
    padding: theme.spacing.lg,
  };

  if (tone === 'surface' || tone === 'raised') {
    return (
      <View
        {...rest}
        style={[
          base,
          {
            backgroundColor: tone === 'surface' ? theme.colors.surface : theme.colors.raised,
            borderColor: theme.colors.line,
          },
          style,
        ]}
      >
        {children}
      </View>
    );
  }

  const [foreground, background] = toneColors[tone];
  return (
    <View
      {...rest}
      style={[
        base,
        {
          backgroundColor: theme.colors[background],
          borderColor: tint(theme.colors[foreground], '38'),
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}
