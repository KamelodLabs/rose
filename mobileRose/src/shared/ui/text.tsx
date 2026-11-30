import { Text, type TextProps, type TextStyle } from 'react-native';
import { useTheme } from '@/shared/theme/theme-provider';
import type { Theme } from '@/shared/theme/theme';

export type TextVariant =
  'display' | 'title' | 'heading' | 'body' | 'small' | 'label' | 'metric' | 'mono';

export type TextTone =
  | 'ink'
  | 'muted'
  | 'primary'
  | 'chartPhysical'
  | 'accent'
  | 'danger'
  | 'warning'
  | 'success'
  | 'info'
  | 'onPrimary';

const toneKey: Record<TextTone, keyof Theme['colors']> = {
  ink: 'ink',
  muted: 'muted',
  primary: 'onContext',
  chartPhysical: 'chartPhysical',
  accent: 'chartFinancial',
  danger: 'danger',
  warning: 'warning',
  success: 'success',
  info: 'info',
  onPrimary: 'onPrimary',
};

function variantStyle(theme: Theme, variant: TextVariant): TextStyle {
  const display = { fontFamily: theme.fonts.display, fontWeight: '600' as const };
  switch (variant) {
    case 'display':
      return {
        ...display,
        fontSize: theme.type.display,
        lineHeight: theme.type.display * 1.12,
        letterSpacing: -0.6,
      };
    case 'title':
      return {
        ...display,
        fontSize: theme.type.title,
        lineHeight: theme.type.title * 1.2,
        letterSpacing: -0.4,
      };
    case 'heading':
      return {
        ...display,
        fontSize: theme.type.heading,
        lineHeight: theme.type.heading * 1.35,
        letterSpacing: -0.15,
      };
    case 'metric':
      return {
        ...display,
        fontSize: theme.type.metric,
        lineHeight: theme.type.metric * 1.05,
        letterSpacing: -0.8,
        fontVariant: ['tabular-nums'],
      };
    case 'label':
      return {
        fontFamily: theme.fonts.sans,
        fontSize: theme.type.label,
        lineHeight: theme.type.label * 1.35,
        fontWeight: '600',
        letterSpacing: 0.25,
      };
    case 'small':
      return {
        fontFamily: theme.fonts.sans,
        fontSize: theme.type.small,
        lineHeight: theme.type.small * 1.45,
        fontWeight: '400',
      };
    case 'mono':
      return {
        fontFamily: theme.fonts.mono,
        fontSize: theme.type.small,
        lineHeight: theme.type.small * 1.5,
        fontVariant: ['tabular-nums'],
      };
    case 'body':
    default:
      return {
        fontFamily: theme.fonts.sans,
        fontSize: theme.type.body,
        lineHeight: theme.type.body * 1.5,
        fontWeight: '400',
      };
  }
}

type AppTextProps = TextProps & {
  variant?: TextVariant;
  tone?: TextTone;
  numeric?: boolean;
};

export function AppText({
  variant = 'body',
  tone = 'ink',
  numeric = false,
  style,
  children,
  ...rest
}: AppTextProps) {
  const theme = useTheme();
  return (
    <Text
      {...rest}
      style={[
        variantStyle(theme, variant),
        { color: theme.colors[toneKey[tone]] },
        numeric && { fontFamily: theme.fonts.mono, fontVariant: ['tabular-nums'] },
        style,
      ]}
    >
      {children}
    </Text>
  );
}
