import { Desk } from '../app/desk';
import { it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Transfer } from '../app/operations/transfer';
import { readEntries } from '../app/journal';
const payload = JSON.stringify({
  version: 1,
  source: 'duspine-mobile',
  project: 'Sur',
  tasks: [{ title: 'Cimbra', due: '', blocked: false, owner: 'Vera' }],
  visits: [{ date: '2027-01-02T07:05:00.000Z', title: 'Cimbra', note: 'En sitio' }],
  reports: [],
});
it('requires a destination review and maps only exact tasks', () => {
  const work = {
    id: 'mapped',
    name: 'Norte',
    activities: [{ name: 'Cimbra', program: 'Obra', underWay: true, critical: false }],
    issues: [],
  };
  render(<Transfer work={work} />);
  fireEvent.change(screen.getByLabelText('Paquete JSON'), { target: { value: payload } });
  fireEvent.click(screen.getByText('Revisar paquete'));
  expect(screen.getByLabelText('Cimbra')).toHaveProperty(
    'value',
    JSON.stringify(['Obra', 'Cimbra']),
  );
  const button = screen.getByText('Confirmar importación');
  expect(button.hasAttribute('disabled')).toBe(true);
  expect(readEntries(work.id)).toHaveLength(0);
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(button);
  expect(readEntries(work.id)).toHaveLength(2);
  expect(readEntries(work.id)[0]?.activity).toBe(JSON.stringify(['Obra', 'Cimbra']));
});
it('offers the same package review inside Dosp without committing on paste', () => {
  const work = { id: 'dosp-import', name: 'Sur', activities: [], issues: [] };
  render(<Desk work={work} />);
  fireEvent.click(screen.getByText('Herramientas'));
  fireEvent.click(screen.getByText('Importar del móvil'));
  fireEvent.change(screen.getByLabelText('Paquete JSON'), { target: { value: payload } });
  fireEvent.click(screen.getByText('Revisar paquete'));
  expect(screen.getByText(/Registros nuevos · 2/)).toBeDefined();
  expect(readEntries(work.id)).toEqual([]);
});
