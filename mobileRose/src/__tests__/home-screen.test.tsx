/* eslint-disable @typescript-eslint/no-require-imports */
import type { ReactNode } from 'react';
import { render, screen } from '@testing-library/react-native';
import { HomeScreen } from '@/features/home';

jest.mock('expo-router', () => ({
  Link: ({ children }: { children: ReactNode }) => children,
}));

jest.mock('expo-image', () => {
  const { View } = require('react-native');
  return { Image: View };
});

jest.mock('react-native-safe-area-context', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    SafeAreaView: ({ children }: { children: ReactNode }) =>
      React.createElement(View, null, children),
  };
});

describe('Duspine mobile shell', () => {
  it('renders the field greeting, project summary and critical alert', async () => {
    await render(<HomeScreen />);

    expect(screen.getByRole('header', { name: 'Buenos días, Mariana' })).toBeTruthy();
    expect(screen.getByText('Torre Alba Norte')).toBeTruthy();
    expect(screen.getByText('Sin conexión')).toBeTruthy();
    expect(screen.getByText('Colado N-04 sin evidencia completa')).toBeTruthy();
    expect(screen.getByText('Reportar avance')).toBeTruthy();
    expect(screen.getByText('Bitácora reciente')).toBeTruthy();
  });
});
