import { TextInput, View, type TextInputProps } from 'react-native';
import { useTheme } from '@/shared/theme/theme-provider';
import { AppText } from './text';

export function Input({ label, ...props }: TextInputProps & { label: string }) {
  const { colors, fonts, radii } = useTheme();
  return (
    <View style={{ gap: 6, flexGrow: 1, flexShrink: 1 }}>
      <AppText variant="small">{label}</AppText>
      <TextInput
        accessibilityLabel={label}
        maxLength={100}
        placeholderTextColor={colors.muted}
        style={{
          backgroundColor: colors.surface,
          color: colors.ink,
          borderColor: colors.controlLine,
          borderWidth: 1,
          borderRadius: radii.control,
          minHeight: props.multiline ? 88 : 48,
          paddingHorizontal: 14,
          paddingVertical: 10,
          fontSize: 16,
          fontFamily: fonts.sans,
          textAlignVertical: props.multiline ? 'top' : 'center',
        }}
        {...props}
      />
    </View>
  );
}
