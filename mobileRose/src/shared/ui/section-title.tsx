import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useTheme } from '@/shared/theme/theme-provider';
import { AppText } from './text';

type SectionTitleProps = {
  title: string;
  trailing?: ReactNode;
};

export function SectionTitle({ title, trailing }: SectionTitleProps) {
  const theme = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: theme.spacing.sm,
      }}
    >
      <AppText variant="heading" accessibilityRole="header">
        {title}
      </AppText>
      {trailing}
    </View>
  );
}
