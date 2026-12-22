import { render, screen } from '@testing-library/react';
import { it, expect } from 'vitest';
import { AgentChat, Session } from '@/features/assistant';

it('renders only the active operation without delaying its result', () => {
  const show = (activity?: 'thinking' | 'reading' | 'building') => (
    <Session.Provider value={{ messages: [], send: () => {}, activity }}>
      <AgentChat greeting="Dosp" intro="" replies={[]} />
    </Session.Provider>
  );
  const view = render(show('thinking'));
  expect(screen.getByText('Dosp está pensando')).toBeDefined();
  view.rerender(show('reading'));
  expect(screen.getByText('Dosp está leyendo los archivos')).toBeDefined();
  view.rerender(show('building'));
  expect(screen.getByText('Dosp está construyendo')).toBeDefined();
  view.rerender(show());
  expect(screen.queryByText('Dosp está construyendo')).toBeNull();
});
