import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ProgramCard } from '..';
import type { ImportPreview, ImportState } from '../model/import-state';
import type { ProgramRevision } from '../model/program';
import { sampleProgram } from './program-fixture';

const revision: ProgramRevision = {
  revision: 2,
  fileName: 'PROGRAMA DE OBRA.xlsx',
  importedAt: '2026-12-08T02:15:00.000Z',
  check: { periodSums: 'match', largestGap: 0 },
  program: sampleProgram,
};

const preview: ImportPreview = {
  fileName: 'PROGRAMA DE OBRA.xlsx',
  sheetName: 'Hoja1',
  activities: 15,
  critical: 9,
  totalDays: 200,
  endDay: 196,
  periods: 10,
  cost: 1473711.7267,
  check: { periodSums: 'match', largestGap: 0 },
  warnings: [
    {
      level: 'info',
      code: 'duration-vs-bar',
      cell: 'C13',
      message: 'ESTRUCTURAS: la barra cubre 46 días y DURACIÓN dice 47; se usa DURACIÓN.',
    },
  ],
  colors: { execution: '#B8DEAB', float: '#DFA2D7' },
};

describe('ProgramCard', () => {
  it('draws the uploaded program as a Gantt with its critical path', () => {
    render(<ProgramCard revision={revision} action={vi.fn()} today="2026-12-08" />);

    expect(screen.getByRole('heading', { name: 'Programa maestro' })).toBeDefined();
    expect(screen.getByText(/Revisión 2 · PROGRAMA DE OBRA\.xlsx/)).toBeDefined();
    const rows = within(
      screen.getByRole('list', { name: 'Actividades del programa' }),
    ).getAllByRole('listitem');
    expect(rows).toHaveLength(3);
    expect(screen.getAllByText('Crítica')).toHaveLength(2);
    expect(screen.getByText('Cuadra con las sumas del archivo')).toBeDefined();
  });

  it('shows an activity’s details on keyboard focus', () => {
    render(<ProgramCard revision={revision} action={vi.fn()} today="2026-12-08" />);
    const [, , instalaciones] = screen.getAllByRole('listitem');
    if (!instalaciones) throw new Error('missing row');

    fireEvent.focus(instalaciones);

    const tooltip = screen.getByRole('tooltip');
    expect(within(tooltip).getByText('días 31–38 · 8 días')).toBeDefined();
    expect(within(tooltip).getByText('2 días; puede terminar hasta el día 40')).toBeDefined();
    expect(within(tooltip).getByText('100% al día 38')).toBeDefined();
  });

  it('lays the program out like the Excel: percentages on the bars and period sums', () => {
    render(<ProgramCard revision={revision} action={vi.fn()} today="2026-12-08" />);

    expect(screen.getByText('60%')).toBeDefined();
    expect(screen.getAllByText('100%')).toHaveLength(3);
    expect(screen.getByText('Sumas')).toBeDefined();
    expect(screen.getByText('$4,500.00')).toBeDefined();
    expect(screen.getByText('$2,800')).toBeDefined();
    expect(screen.getByText('$1,700')).toBeDefined();
    expect(screen.getByText('Porcentaje acumulado')).toBeDefined();
    // The first period's share and its cumulative share are the same figure.
    expect(screen.getAllByText('62.22%')).toHaveLength(2);
    expect(screen.getByText('37.78%')).toBeDefined();
    expect(screen.getByText('100.00%')).toBeDefined();
  });

  it('asks for the Excel while the project has no program', () => {
    render(<ProgramCard revision={null} action={vi.fn()} today="2026-12-08" />);

    expect(screen.getByText('Todavía no hay programa para esta obra.')).toBeDefined();
    expect(screen.getByText('Arrastra aquí el Excel del programa de obra')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Subir programa (.xlsx)' })).toBeDefined();
    expect(screen.queryByRole('list', { name: 'Actividades del programa' })).toBeNull();
  });

  it('previews the reading and saves it as a new revision', async () => {
    const action = vi.fn(async (_state: ImportState, data: FormData): Promise<ImportState> =>
      data.get('intent') === 'save'
        ? { status: 'saved', revision: 3, fileName: 'PROGRAMA DE OBRA.xlsx' }
        : { status: 'preview', preview },
    );
    render(<ProgramCard revision={null} action={action} today="2026-12-08" />);
    const file = new File(['xlsx'], 'PROGRAMA DE OBRA.xlsx');

    fireEvent.change(screen.getByLabelText('Archivo del programa de obra'), {
      target: { files: [file] },
    });

    expect(await screen.findByText('Revisa la lectura antes de guardar')).toBeDefined();
    expect(
      screen.getByText(/15 actividades · 9 sin holgura · termina el día 196 de 200/),
    ).toBeDefined();
    expect(screen.getByText(/C13: ESTRUCTURAS/)).toBeDefined();
    expect(action.mock.calls[0]?.[1].get('intent')).toBe('preview');

    fireEvent.change(screen.getByLabelText('Fecha de inicio (opcional)'), {
      target: { value: '2027-01-04' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar como nueva revisión' }));

    expect(
      await screen.findByText('Revisión 3 guardada desde PROGRAMA DE OBRA.xlsx.'),
    ).toBeDefined();
    const saved = action.mock.calls[1]?.[1];
    expect(saved?.get('intent')).toBe('save');
    expect(saved?.get('startsOn')).toBe('2027-01-04');
    expect(saved?.get('file')).toBe(file);
  });

  it('shows why a file could not be read', async () => {
    const action = vi.fn(async (): Promise<ImportState> => ({
      status: 'error',
      message: 'No pudimos abrir el archivo.',
    }));
    render(<ProgramCard revision={null} action={action} today="2026-12-08" />);

    fireEvent.change(screen.getByLabelText('Archivo del programa de obra'), {
      target: { files: [new File(['x'], 'notas.txt')] },
    });

    expect((await screen.findByRole('alert')).textContent).toBe('No pudimos abrir el archivo.');
  });
});
