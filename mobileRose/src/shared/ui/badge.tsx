import { View } from 'react-native';
import { useTheme } from '@/shared/theme/theme-provider';
import { tint } from '@/shared/theme/theme';
import { AppText } from './text';
import { Icon, type IconName } from './icon';

export type BadgeTone =
  'neutral' | 'primary' | 'accent' | 'danger' | 'warning' | 'success' | 'info';

type BadgeProps = {
  children: string;
  tone?: BadgeTone;
  icon?: IconName;
};

const tones = {
  neutral: ['muted', 'raised'],
  primary: ['onContext', 'context'],
  accent: ['chartFinancial', 'raised'],
  danger: ['danger', 'dangerBg'],
  warning: ['warning', 'warningBg'],
  success: ['success', 'successBg'],
  info: ['info', 'infoBg'],
} as const;

export function Badge({ children, tone = 'neutral', icon }: BadgeProps) {
  const theme = useTheme();
  const [foreground, background] = tones[tone];
  const color = theme.colors[foreground];
  const border = tone === 'neutral' || tone === 'primary' ? theme.colors.line : tint(color, '38');

  return (
    <View
      style={{
        alignSelf: 'flex-start',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: border,
        backgroundColor: theme.colors[background],
        paddingHorizontal: 8,
        paddingVertical: 4,
      }}
    >
      {icon ? <Icon name={icon} size={11} color={color} /> : null}
      <AppText variant="label" style={{ color, fontSize: 10, lineHeight: 13, letterSpacing: 0.2 }}>
        {children}
      </AppText>
    </View>
  );
}
