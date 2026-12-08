import type { AnchorHTMLAttributes, ReactNode } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const router = vi.hoisted(() => ({ replace: vi.fn() }));

vi.mock('next/navigation', () => ({
  usePathname: () => '/programa',
  useRouter: () => router,
}));

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...rest
  }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

import { ProgramCard } from '..';
import type { ImportPreview, ImportState } from '../model/import-state';
import type { ProgramRevision, ProgramView } from '../model/program';
import { sampleProgram } from './program-fixture';

const revision: ProgramRevision = {
  revision: 2,
  fileName: 'PROGRAMA DE OBRA.xlsx',
  importedAt: '2026-12-08T02:15:00.000Z',
  check: { periodSums: 'match', largestGap: 0 },
  program: sampleProgram,
};

/** The obra with two programs, the general one in view. */
const view: ProgramView = {
  programs: [
    { id: '1', name: 'Programa general', revision: 2, importedAt: '2026-12-08T02:15:00.000Z' },
    { id: '4', name: 'Instalaciones', revision: 1, importedAt: '2026-12-07T21:00:00.000Z' },
  ],
  currentId: '1',
  revision,
};

const empty: ProgramView = { programs: [], currentId: null, revision: null };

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
    render(<ProgramCard view={view} action={vi.fn()} today="2026-12-08" />);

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
    render(<ProgramCard view={view} action={vi.fn()} today="2026-12-08" />);
    const [, , instalaciones] = screen.getAllByRole('listitem');
    if (!instalaciones) throw new Error('missing row');

    fireEvent.focus(instalaciones);

    const tooltip = screen.getByRole('tooltip');
    expect(within(tooltip).getByText('días 31–38 · 8 días')).toBeDefined();
    expect(within(tooltip).getByText('2 días; puede terminar hasta el día 40')).toBeDefined();
    expect(within(tooltip).getByText('100% al día 38')).toBeDefined();
  });

  it('lays the program out like the Excel: percentages on the bars and period sums', () => {
    render(<ProgramCard view={view} action={vi.fn()} today="2026-12-08" />);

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
    render(<ProgramCard view={empty} action={vi.fn()} today="2026-12-08" />);

    expect(screen.getByText('Todavía no hay programa para esta obra.')).toBeDefined();
    expect(screen.getByText('Arrastra aquí el Excel del programa de obra')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Subir programa (.xlsx)' })).toBeDefined();
    expect(screen.queryByRole('list', { name: 'Actividades del programa' })).toBeNull();
  });

  /** An upload that previews `preview` and saves as revision `revision` of program `programId`. */
  function uploads(saved: { revision: number; programId: string }) {
    return vi.fn(async (_state: ImportState, data: FormData): Promise<ImportState> =>
      data.get('intent') === 'save'
        ? { status: 'saved', fileName: 'PROGRAMA DE OBRA.xlsx', ...saved }
        : { status: 'preview', preview },
    );
  }

  function chooseFile(name = 'PROGRAMA DE OBRA.xlsx') {
    const file = new File(['xlsx'], name);
    fireEvent.change(screen.getByLabelText('Archivo del programa de obra'), {
      target: { files: [file] },
    });
    return file;
  }

  it('previews the reading and saves it as a new revision of the program in view', async () => {
    const action = uploads({ revision: 3, programId: '1' });
    render(<ProgramCard view={view} action={action} today="2026-12-08" />);

    fireEvent.click(screen.getByRole('button', { name: 'Subir nueva revisión' }));
    const file = chooseFile();

    expect(await screen.findByText('Revisa la lectura antes de guardar')).toBeDefined();
    expect(
      screen.getByText(/15 actividades · 9 sin holgura · termina el día 196 de 200/),
    ).toBeDefined();
    expect(screen.getByText(/C13: ESTRUCTURAS/)).toBeDefined();
    expect(action.mock.calls[0]?.[1].get('intent')).toBe('preview');
    expect(screen.getByText('Nueva revisión de').textContent).toBe(
      'Nueva revisión de Programa general',
    );
    expect(screen.queryByLabelText('Nombre del programa')).toBeNull();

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
    expect(saved?.get('programId')).toBe('1');
    expect(saved?.get('programName')).toBeNull();
    // The program in view stays in view.
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('makes the obra’s first program, named after its file until someone renames it', async () => {
    const action = uploads({ revision: 1, programId: '1' });
    render(<ProgramCard view={empty} action={action} today="2026-12-08" />);

    chooseFile();
    const name = (await screen.findByLabelText('Nombre del programa')) as HTMLInputElement;
    expect(name.value).toBe('PROGRAMA DE OBRA');
    fireEvent.change(name, { target: { value: '  Programa general ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar como programa nuevo' }));

    await vi.waitFor(() => expect(router.replace).toHaveBeenCalled());
    const saved = action.mock.calls[1]?.[1];
    expect(saved?.get('programName')).toBe('  Programa general ');
    expect(saved?.get('programId')).toBeNull();
    expect(router.replace).toHaveBeenCalledWith('/programa?programa=1', { scroll: false });
  });

  it('switches between the obra’s programs from the picker', () => {
    render(<ProgramCard view={view} action={vi.fn()} today="2026-12-08" />);
    const toggle = screen.getByRole('button', { name: 'Programa en vista: Programa general' });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');

    fireEvent.click(toggle);

    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    const list = screen.getByRole('list', { name: 'Programas de la obra' });
    const [general, instalaciones] = within(list).getAllByRole('link');
    expect(general?.getAttribute('href')).toBe('/programa?programa=1');
    expect(general?.getAttribute('aria-current')).toBe('page');
    expect(general?.textContent).toContain('Revisión 2');
    expect(instalaciones?.getAttribute('href')).toBe('/programa?programa=4');
    expect(instalaciones?.hasAttribute('aria-current')).toBe(false);
    expect(instalaciones?.textContent).toContain('Instalaciones');

    // Escape shuts it and gives the focus back to the button.
    fireEvent.keyDown(instalaciones!, { key: 'Escape' });
    expect(screen.queryByRole('list', { name: 'Programas de la obra' })).toBeNull();
    expect(document.activeElement).toBe(toggle);
  });

  it('starts a new program from the picker, and shows it once saved', async () => {
    const action = uploads({ revision: 1, programId: '7' });
    render(<ProgramCard view={view} action={action} today="2026-12-08" />);

    fireEvent.click(screen.getByRole('button', { name: 'Programa en vista: Programa general' }));
    fireEvent.click(screen.getByRole('button', { name: 'Nuevo programa' }));
    expect(screen.queryByRole('list', { name: 'Programas de la obra' })).toBeNull();
    chooseFile('acabados torre.xlsx');

    const name = (await screen.findByLabelText('Nombre del programa')) as HTMLInputElement;
    expect(name.value).toBe('acabados torre');
    fireEvent.change(name, { target: { value: '   ' } });
    const save = screen.getByRole('button', { name: 'Guardar como programa nuevo' });
    expect(save.hasAttribute('disabled')).toBe(true);
    fireEvent.change(name, { target: { value: 'Acabados' } });
    fireEvent.click(save);

    await vi.waitFor(() =>
      expect(router.replace).toHaveBeenCalledWith('/programa?programa=7', { scroll: false }),
    );
    const saved = action.mock.calls[1]?.[1];
    expect(saved?.get('programName')).toBe('Acabados');
    expect(saved?.get('programId')).toBeNull();
  });

  it('shows why a file could not be read', async () => {
    const action = vi.fn(async (): Promise<ImportState> => ({
      status: 'error',
      message: 'No pudimos abrir el archivo.',
    }));
    render(<ProgramCard view={empty} action={action} today="2026-12-08" />);

    fireEvent.change(screen.getByLabelText('Archivo del programa de obra'), {
      target: { files: [new File(['x'], 'notas.txt')] },
    });

    expect((await screen.findByRole('alert')).textContent).toBe('No pudimos abrir el archivo.');
  });
});
