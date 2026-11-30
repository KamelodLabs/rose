import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useTheme } from '@/shared/theme/theme-provider';
import { AppText } from './text';

type PageHeaderProps = {
  title: string;
  meta?: string;
  description?: string;
  trailing?: ReactNode;
};

export function PageHeader({ title, meta, description, trailing }: PageHeaderProps) {
  const theme = useTheme();
  return (
    <View style={{ gap: theme.spacing.sm }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <View style={{ flex: 1, gap: 2 }}>
          {meta ? (
            <AppText variant="label" tone="muted">
              {meta}
            </AppText>
          ) : null}
          <AppText variant="display" accessibilityRole="header">
            {title}
          </AppText>
        </View>
        {trailing}
      </View>
      {description ? (
        <AppText variant="small" tone="muted" style={{ maxWidth: 360 }}>
          {description}
        </AppText>
      ) : null}
    </View>
  );
}
