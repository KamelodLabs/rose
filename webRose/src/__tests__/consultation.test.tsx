import { it, expect } from 'vitest';
import { render, fireEvent, screen } from '@testing-library/react';
import { Journal } from '../app/field-journal';
import { Briefing } from '../app/briefing';
import { Desk } from '../app/desk';
import { Planner } from '../app/operations/planner';
import { Documents } from '../app/operations/documents';
import { loadThread } from '../app/thread';
const work = {
  id: 'guest',
  name: 'Obra',
  activities: [],
  issues: [],
  plan: { title: 'General', days: 3, rows: [{ name: 'Corte', startDay: 1, durationDays: 3 }] },
};
function consult() {
  const member = { email: 'reader@example.org', active: true, role: 'Consulta' };
  localStorage.setItem(
    'duspine/ops/v1/team/guest',
    JSON.stringify({ members: [member], as: member.email }),
  );
}
it('keeps plan filters enabled and omits write operations in consultation', () => {
  consult();
  render(<Planner work={work} />);
  expect(screen.getByLabelText('Vista').matches(':disabled')).toBe(false);
  expect(screen.getByLabelText('Actividad o responsable').matches(':disabled')).toBe(false);
  expect(screen.queryByText('Nueva actividad')).toBeNull();
  expect(screen.queryByText('Editar')).toBeNull();
  fireEvent.change(screen.getByLabelText('Actividad o responsable'), { target: { value: 'Muro' } });
  expect(screen.queryByText('Corte')).toBeNull();
});
it('allows a private report to be downloaded, cancelled and discarded without approval', () => {
  consult();
  render(<Desk work={work} />);
  fireEvent.click(screen.getByText('Preparar informe'));
  expect(screen.queryByText('Guardar reporte')).toBeNull();
  expect(screen.getByText('Descargar borrador')).toBeDefined();
  fireEvent.click(screen.getByText('Cancelar'));
  expect(loadThread(work.id).goals[0]?.stage).toBe('cancelled');
  fireEvent.click(screen.getByText('Descartar borrador'));
  expect(loadThread(work.id).goals).toHaveLength(0);
});
it('replaces capture links with journal inspection for readers', () => {
  consult();
  const active = {
    ...work,
    activities: [{ name: 'Corte', program: 'Base', underWay: true, critical: false }],
  };
  const home = render(
    <Briefing work={active} entries={[]}>
      {null}
    </Briefing>,
  );
  expect(screen.queryByText(/Registrar|Añadir registro/)).toBeNull();
  expect(screen.getByRole('link', { name: /Corte .*Consultar/ })).toBeDefined();
  home.unmount();
  render(<Journal work={active} type="campo" target={JSON.stringify(['Base', 'Corte'])} />);
  expect(screen.getByText(/Solo lectura · Tu rol de Consulta/)).toBeDefined();
  expect(screen.queryByText('Importar del móvil')).toBeNull();
  expect(screen.getByDisplayValue('Corte')).toBeDefined();
});
it('exposes no upload affordance to viewers', () => {
  consult();
  const view = render(<Documents work={work} />);
  expect(view.container.querySelector('input[type=file]')).toBeNull();
  expect(screen.getByText(/Solo lectura/)).toBeDefined();
});
