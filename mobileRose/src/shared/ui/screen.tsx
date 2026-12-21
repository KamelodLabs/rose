import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import {
  useWindowDimensions,
  Keyboard,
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
  stickyHeaderIndices?: number[];
  contentStyle?: StyleProp<ViewStyle>;
};

export function Screen({ children, footer, contentStyle, stickyHeaderIndices }: ScreenProps) {
  const theme = useTheme();
  const frame = useRef<ComponentRef<typeof View>>(null);
  const [inset, setInset] = useState(0);
  function measure() {
    if (Platform.OS !== 'android') return;
    frame.current?.measure?.((...bounds) => {
      // Keyboard coordinates are screen-relative, including the workspace status above the tabs.
      const [, , , height, , y] = bounds;
      const keyboard = Keyboard.metrics();
      setInset(keyboard ? Math.max(0, y + height - keyboard.screenY) : 0);
    });
  }
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const show = Keyboard.addListener('keyboardDidShow', measure);
    const hide = Keyboard.addListener('keyboardDidHide', () => setInset(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return (
    <View
      ref={frame}
      collapsable={false}
      style={{ flex: 1, paddingBottom: inset }}
      onLayout={measure}
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <SafeAreaView
          edges={['top', 'left', 'right']}
          style={{ flex: 1, backgroundColor: theme.colors.canvas }}
        >
          <ScrollView
            stickyHeaderIndices={stickyHeaderIndices}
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
    </View>
  );
}

export function Stack({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return <View style={{ gap: theme.spacing.sm }}>{children}</View>;
}

export function useWideWorkspace() {
  const { width, fontScale } = useWindowDimensions();
  return width >= Math.max(840, 780 * fontScale);
}
export function WorkspacePanes({
  children,
  support,
  compact,
}: {
  children: ReactNode;
  support: ReactNode;
  compact?: ReactNode;
}) {
  const { colors } = useTheme();
  const wide = useWideWorkspace();
  if (!wide) return <>{compact ?? children}</>;
  return (
    <View style={{ flex: 1, flexDirection: 'row', backgroundColor: colors.canvas }}>
      <View style={{ flex: 3 }}>{children}</View>
      <View style={{ flex: 2, borderLeftWidth: 1, borderColor: colors.line }}>
        <Screen>{support}</Screen>
      </View>
    </View>
  );
}
