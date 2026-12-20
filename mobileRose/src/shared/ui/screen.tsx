import type { ReactNode } from 'react';
import {
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '@/shared/theme/theme-provider';

type ScreenProps = {
  children: ReactNode;
  footer?: ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
};

export function Screen({ children, footer, contentStyle }: ScreenProps) {
  const theme = useTheme();
  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'web' ? undefined : 'padding'}
    >
      <SafeAreaView
        edges={['top', 'left', 'right']}
        style={{ flex: 1, backgroundColor: theme.colors.canvas }}
      >
        <ScrollView
          contentContainerStyle={[
            {
              paddingHorizontal: theme.layout.screenPadding,
              paddingTop: theme.spacing.lg,
              paddingBottom: theme.spacing.xxl,
              gap: theme.spacing.lg,
            },
            contentStyle,
          ]}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets={false}
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
        {footer}
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

export function Stack({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return <View style={{ gap: theme.spacing.sm }}>{children}</View>;
}
