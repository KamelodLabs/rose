import { screen, render, fireEvent } from '@testing-library/react';
import { expect, it } from 'vitest';
import { Journal } from '../app/field-journal';
import { readEntries } from '../app/journal';
const work = {
  id: 'active',
  name: 'Centro',
  issues: [],
  activities: [{ name: 'Puertas', program: 'Fachada', underWay: true, critical: false }],
};
function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}
it('keeps a project draft, then records the selected activity', () => {
  const view = render(<Journal work={work} type="campo" />);
  fill('Observaciones', 'Instaladas');
  view.unmount();
  render(<Journal work={work} type="campo" />);
  expect(screen.getByDisplayValue('Instaladas')).toBeDefined();
  fill('Avance acumulado (%)', '80');
  fireEvent.click(screen.getByText('Guardar avance'));
  expect(screen.queryByLabelText('Observaciones')).toBeNull();
  fireEvent.click(screen.getByText('Registrar avance'));
  expect((screen.getByLabelText('Avance acumulado (%)') as HTMLInputElement).value).toBe('80');
  expect(readEntries('active')[0]).toMatchObject({
    title: 'Puertas',
    body: 'Instaladas',
    progress: 80,
  });
});
it('allows local alerts to be resolved and reopened', () => {
  render(<Journal work={work} type="alerta" />);
  fill('Título', 'Acceso');
  fill('Mensaje', 'Cerrar puerta');
  fireEvent.click(screen.getByText('Guardar alerta'));
  fireEvent.click(screen.getByText('Resolver'));
  expect(readEntries('active')[0]?.closed).toBe(true);
  fireEvent.click(screen.getByText('Reabrir'));
  expect(readEntries('active')[0]?.closed).toBe(false);
});
