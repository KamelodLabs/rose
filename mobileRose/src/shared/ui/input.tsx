import { useState } from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';
import { useTheme } from '@/shared/theme/theme-provider';
import { AppText } from './text';

export function Input({ label, ...props }: TextInputProps & { label: string }) {
  const [focused, set] = useState(false);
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
          borderColor: focused ? colors.focus : colors.controlLine,
          boxShadow: focused ? '0 0 0 3px ' + colors.context : undefined,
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
        onFocus={(e) => {
          set(true);
          props.onFocus?.(e);
        }}
        onBlur={(e) => {
          set(false);
          props.onBlur?.(e);
        }}
      />
    </View>
  );
}
