import { section, Wave } from '@/shared/ui/section';
import { WorkspaceProvider } from '@/shared/workspace/provider';
import { useFonts } from 'expo-font';
import { Tabs } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { Platform, StatusBar, type ColorValue } from 'react-native';
import { ThemeProvider, useTheme } from '@/shared/theme/theme-provider';
import { Icon } from '@/shared/ui/icon';

SplashScreen.preventAutoHideAsync();

function tabColor(color: ColorValue, fallback: string): string {
  return typeof color === 'string' ? color : fallback;
}

function TabsLayout() {
  const theme = useTheme();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: true,
        animation: 'none',
        tabBarActiveTintColor: section.signal,
        tabBarActiveBackgroundColor: section.divider,
        tabBarInactiveTintColor: section.secondary,
        tabBarStyle: {
          ...(Platform.OS === 'web' ? { height: 68, paddingBottom: 8, paddingTop: 4 } : {}),
          backgroundColor: section.index,
          borderTopColor: theme.colors.line,
        },
        tabBarLabelStyle: {
          fontFamily: theme.fonts.sans,
          fontSize: 12,
          fontWeight: '600',
        },
        sceneStyle: { backgroundColor: theme.colors.canvas },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Inicio',
          tabBarIcon: ({ color }) => (
            <Icon name="slab" size={22} color={tabColor(color, theme.colors.onContext)} />
          ),
        }}
      />
      <Tabs.Screen
        name="programa"
        options={{
          title: 'Plan',
          tabBarIcon: ({ color }) => (
            <Icon name="layers" size={22} color={tabColor(color, theme.colors.onContext)} />
          ),
        }}
      />
      <Tabs.Screen
        name="campo"
        options={{
          title: 'Campo',
          tabBarIcon: ({ color }) => (
            <Icon name="workflow" size={22} color={tabColor(color, theme.colors.onContext)} />
          ),
        }}
      />
      <Tabs.Screen
        name="drive"
        options={{
          title: 'Drive',
          tabBarIcon: ({ color }) => (
            <Icon name="folder" size={22} color={tabColor(color, theme.colors.onContext)} />
          ),
        }}
      />
      <Tabs.Screen
        name="asistente"
        options={{
          title: 'Dosp',
          tabBarIcon: ({ color }) => <Wave color={tabColor(color, section.signal)} />,
        }}
      />
    </Tabs>
  );
}

function SystemStatusBar() {
  const { scheme } = useTheme();
  return <StatusBar barStyle={scheme === 'dark' ? 'light-content' : 'dark-content'} />;
}

export default function RootLayout() {
  const [loaded, error] = useFonts({
    SpaceGrotesk: require('../../assets/fonts/space-grotesk.ttf'),
    InstrumentSans: require('../../assets/fonts/instrument-sans.ttf'),
    SourceCodePro: require('../../assets/fonts/source-code-pro.ttf'),
  });

  useEffect(() => {
    if (loaded || error) {
      void SplashScreen.hideAsync();
    }
  }, [loaded, error]);

  if (!loaded && !error) return null;

  return (
    <ThemeProvider>
      <SystemStatusBar />
      <WorkspaceProvider>
        <TabsLayout />
      </WorkspaceProvider>
    </ThemeProvider>
  );
}
