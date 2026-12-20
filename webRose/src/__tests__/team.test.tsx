import { render, screen, fireEvent } from '@testing-library/react';
import { expect, it } from 'vitest';
import { Team } from '../app/operations/team';
it('invites and simulates a read-only member in only the selected project', () => {
  const view = render(<Team id="first" projects={[]} choose={async () => {}} />);
  fireEvent.change(screen.getByLabelText('Correo'), { target: { value: 'test@example.org' } });
  fireEvent.click(screen.getByText('Preparar invitación'));
  fireEvent.click(screen.getByText('Simular aceptación'));
  fireEvent.click(screen.getByText('Entrar como miembro'));
  expect(screen.queryByText('Preparar invitación')).toBeNull();
  view.unmount();
  render(<Team id="second" projects={[]} choose={async () => {}} />);
  expect(screen.queryByText(/test@example/)).toBeNull();
});
