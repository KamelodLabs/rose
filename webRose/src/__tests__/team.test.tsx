import { render, screen, fireEvent } from '@testing-library/react';
import { expect, it } from 'vitest';
import { Team, WriteScope } from '../app/operations/team';
it('invites and simulates a read-only member in only the selected project', () => {
  const view = render(<Team id="first" projects={[]} choose={async () => {}} />);
  fireEvent.click(screen.getByText('Invitar persona'));
  fireEvent.change(screen.getByLabelText('Correo'), { target: { value: 'test@example.org' } });
  fireEvent.change(screen.getByLabelText('Equipo'), { target: { value: 'Consulta' } });
  fireEvent.click(screen.getByText('Preparar invitación'));
  expect(screen.queryByText(/Consulta · Consulta/)).toBeNull();
  fireEvent.click(screen.getByText('Activar en este dispositivo'));
  fireEvent.click(screen.getByText('Ver como miembro'));
  expect(screen.queryByText('Preparar invitación')).toBeNull();
  const locked = render(
    <WriteScope id="first">
      <button>Guardar cambios</button>
    </WriteScope>,
  );
  expect(screen.getByText('Guardar cambios').matches(':disabled')).toBe(true);
  locked.unmount();
  view.unmount();
  render(<Team id="second" projects={[]} choose={async () => {}} />);
  expect(screen.queryByText(/test@example/)).toBeNull();
});
