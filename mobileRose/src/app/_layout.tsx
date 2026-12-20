import { WorkspaceProvider } from '@/shared/workspace/provider';
import { useFonts } from 'expo-font';
import { Tabs } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { StatusBar, type ColorValue } from 'react-native';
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
        tabBarActiveTintColor: theme.colors.onContext,
        tabBarActiveBackgroundColor: theme.colors.context,
        tabBarInactiveTintColor: theme.colors.muted,
        tabBarStyle: {
          backgroundColor: theme.colors.surface,
          borderTopColor: theme.colors.line,
        },
        tabBarLabelStyle: {
          fontFamily: theme.fonts.sans,
          fontSize: 10,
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
            <Icon name="dashboard" size={22} color={tabColor(color, theme.colors.onContext)} />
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
          tabBarIcon: ({ color }) => (
            <Icon name="chart-line" size={22} color={tabColor(color, theme.colors.onContext)} />
          ),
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
