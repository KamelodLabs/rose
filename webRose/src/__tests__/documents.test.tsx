import { expect, it } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Documents } from '../app/operations/documents';

it('persists the project folders and navigates without leaving the file workspace', () => {
  const work = { id: 'docs', name: 'Sitio', activities: [], issues: [] };
  const page = render(<Documents work={work} />);
  fireEvent.click(screen.getByText('Nueva carpeta'));
  fireEvent.change(screen.getByLabelText('Nombre de carpeta'), { target: { value: 'Planos' } });
  fireEvent.click(screen.getByText('Crear carpeta'));
  expect(screen.getByText('Planos').getAttribute('aria-pressed')).toBe('true');
  page.unmount();
  render(<Documents work={work} />);
  fireEvent.click(screen.getByText('Planos'));
  expect(screen.getByText('Planos').getAttribute('aria-pressed')).toBe('true');
});
