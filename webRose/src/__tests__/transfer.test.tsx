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
  fireEvent.change(screen.getByLabelText('Pegar contenido de la copia'), {
    target: { value: payload },
  });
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
  fireEvent.change(screen.getByLabelText('Pegar contenido de la copia'), {
    target: { value: payload },
  });
  fireEvent.click(screen.getByText('Revisar paquete'));
  expect(screen.getByText(/Registros nuevos · 2/)).toBeDefined();
  expect(readEntries(work.id)).toEqual([]);
});

it('reviews a long copy in sections and imports rows outside the visible page', () => {
  const work = { id: 'multi-page', name: 'Sur', activities: [], issues: [] };
  const tasks = Array.from({ length: 24 }, (_, i) => ({
    title: 'Etapa ' + i,
    due: '',
    owner: 'Ana',
    blocked: false,
  }));
  render(<Transfer work={work} />);
  fireEvent.change(screen.getByLabelText('Pegar contenido de la copia'), {
    target: { value: JSON.stringify({ ...JSON.parse(payload), tasks, visits: [] }) },
  });
  fireEvent.click(screen.getByText('Revisar paquete'));
  expect(screen.queryByText('Tarea móvil · Etapa 23')).toBeNull();
  expect(screen.queryByRole('combobox')).toBeNull();
  fireEvent.click(screen.getByText('Siguiente'));
  expect(screen.getByText('Tarea móvil · Etapa 23')).toBeDefined();
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(screen.getByText('Confirmar importación'));
  expect(readEntries(work.id)).toHaveLength(24);
});
