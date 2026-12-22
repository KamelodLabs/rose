import { Pressable, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '@/shared/theme/theme-provider';
import { AppText } from './text';
import { Icon, type IconName } from './icon';

export type ButtonVariant = 'primary' | 'secondary' | 'quiet' | 'danger';

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  icon?: IconName;
  disabled?: boolean;
  expanded?: boolean;
  accessibilityHint?: string;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
};

function textFor(variant: ButtonVariant) {
  if (variant === 'primary') return 'onPrimary';
  if (variant === 'quiet') return 'onContext';
  if (variant === 'danger') return 'danger';
  return 'ink';
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  disabled = false,
  expanded,
  accessibilityHint,
  fullWidth = false,
  style,
}: ButtonProps) {
  const theme = useTheme();
  const textColor = theme.colors[textFor(variant)];
  const background =
    variant === 'primary'
      ? theme.colors.primary
      : variant === 'secondary'
        ? theme.colors.surface
        : 'transparent';
  const border =
    variant === 'secondary'
      ? theme.colors.line
      : variant === 'danger'
        ? theme.colors.danger
        : 'transparent';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled, expanded }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [
        {
          minHeight: theme.layout.minTarget,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          borderRadius: theme.radii.control,
          borderWidth: 1,
          borderColor: border,
          backgroundColor: background,
          paddingHorizontal: theme.spacing.lg,
          paddingVertical: theme.spacing.sm,
        },
        fullWidth && { alignSelf: 'stretch' },
        pressed && variant === 'primary' && { backgroundColor: theme.colors.primaryPressed },
        pressed && variant !== 'primary' && { backgroundColor: theme.colors.inset },
        disabled && { opacity: 0.5 },
        style,
      ]}
    >
      {icon ? <Icon name={icon} size={16} color={textColor} /> : null}
      <AppText
        style={{ flexShrink: 1, color: textColor, fontSize: 14, lineHeight: 18, fontWeight: '600' }}
      >
        {label}
      </AppText>
    </Pressable>
  );
}
