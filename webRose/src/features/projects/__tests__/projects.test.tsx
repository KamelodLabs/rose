import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const router = vi.hoisted(() => ({ replace: vi.fn() }));

vi.mock('next/navigation', () => ({
  usePathname: () => '/programa',
  useRouter: () => router,
}));

import { FirstProject, getDemoPortfolio, ProjectsTable, ProjectSwitcher } from '..';
import type { Project, ProjectFormState } from '../model/project';

const obras: Project[] = [
  { id: 'torre-alba', name: 'Torre Alba', location: 'Monterrey, N.L.' },
  { id: 'escuela-cetis-112', name: 'Escuela CETIS 112', location: null },
];

function trigger(): HTMLElement {
  return screen.getByRole('button', { expanded: false });
}

function panel(): HTMLElement {
  const open = screen.getByRole('button', { expanded: true });
  const element = document.getElementById(open.getAttribute('aria-controls') ?? '');
  if (!element) throw new Error('no panel');
  return element;
}

function renderSwitcher(projects: Project[], currentId: string | null) {
  const choose = vi.fn(async () => {});
  const save = vi.fn(async (): Promise<ProjectFormState> => ({
    status: 'saved',
    id: 'nueva-obra',
  }));
  render(<ProjectSwitcher projects={projects} currentId={currentId} choose={choose} save={save} />);
  return { choose, save };
}

describe('ProjectsTable', () => {
  it('renders the demo portfolio, one row per obra with signed deviation', async () => {
    const projects = await getDemoPortfolio();
    render(<ProjectsTable projects={projects} />);

    expect(screen.getByText(`${projects.length} proyectos`)).toBeDefined();
    expect(screen.getAllByRole('row')).toHaveLength(projects.length + 1);
    expect(screen.getByText('-3.5 pp')).toBeDefined();
    expect(screen.getByText('+2.5 pp')).toBeDefined();
  });
});

describe('ProjectSwitcher', () => {
  it('reads as the obra in view and lists the obras, that one marked', () => {
    renderSwitcher(obras, 'escuela-cetis-112');

    expect(trigger().textContent).toContain('Obra en vista: Escuela CETIS 112');
    fireEvent.click(trigger());

    const items = within(within(panel()).getByRole('list', { name: 'Obras' })).getAllByRole(
      'button',
    );
    expect(items.map((item) => item.textContent)).toEqual([
      'Torre AlbaMonterrey, N.L.',
      'Escuela CETIS 112',
    ]);
    expect(items[1]?.getAttribute('aria-current')).toBe('true');
    expect(items[0]?.getAttribute('aria-current')).toBeNull();
  });

  it('puts another obra in view and drops the program of the one left behind', async () => {
    router.replace.mockClear();
    const { choose } = renderSwitcher(obras, 'escuela-cetis-112');
    fireEvent.click(trigger());

    await act(async () => {
      fireEvent.click(within(panel()).getByRole('button', { name: /Torre Alba/ }));
    });

    expect(choose).toHaveBeenCalledWith('torre-alba');
    expect(router.replace).toHaveBeenCalledWith('/programa');
  });

  it('does nothing when the obra picked is already in view', () => {
    const { choose } = renderSwitcher(obras, 'torre-alba');
    fireEvent.click(trigger());
    fireEvent.click(within(panel()).getByRole('button', { name: /Torre Alba/ }));

    expect(choose).not.toHaveBeenCalled();
    expect(screen.queryByRole('list', { name: 'Obras' })).toBeNull();
  });

  it('edits the obra in view in the same panel, starting from its name and place', async () => {
    const { save } = renderSwitcher(obras, 'torre-alba');
    fireEvent.click(trigger());
    fireEvent.click(within(panel()).getByRole('button', { name: 'Editar esta obra' }));

    const name = screen.getByLabelText('Nombre de la obra') as HTMLInputElement;
    expect(name.value).toBe('Torre Alba');
    expect((screen.getByLabelText('Ubicación (opcional)') as HTMLInputElement).value).toBe(
      'Monterrey, N.L.',
    );
    fireEvent.change(name, { target: { value: 'Torre Alba Sur' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    });

    const sent = (save.mock.calls[0] as unknown[] | undefined)?.[1] as FormData | undefined;
    expect(sent?.get('id')).toBe('torre-alba');
    expect(sent?.get('name')).toBe('Torre Alba Sur');
    expect(screen.queryByLabelText('Nombre de la obra')).toBeNull();
  });

  it('with no obra yet, reads "Nueva obra" and opens on the form to create one', async () => {
    router.replace.mockClear();
    const { save } = renderSwitcher([], null);

    expect(trigger().textContent).toContain('Nueva obra');
    fireEvent.click(trigger());
    const create = screen.getByRole('button', { name: 'Crear obra' }) as HTMLButtonElement;
    expect(create.disabled).toBe(true);

    fireEvent.change(screen.getByLabelText('Nombre de la obra'), {
      target: { value: 'Nueva obra' },
    });
    await act(async () => {
      fireEvent.click(create);
    });

    const sent = (save.mock.calls[0] as unknown[] | undefined)?.[1] as FormData | undefined;
    expect(sent?.get('id')).toBeNull();
    expect(sent?.get('name')).toBe('Nueva obra');
    expect(router.replace).toHaveBeenCalledWith('/programa');
  });

  it('keeps what was typed and says why when the server refuses it', async () => {
    const choose = vi.fn(async () => {});
    const save = vi.fn(async (): Promise<ProjectFormState> => ({
      status: 'error',
      message: 'Ya hay una obra con ese nombre.',
    }));
    render(<ProjectSwitcher projects={obras} currentId="torre-alba" choose={choose} save={save} />);
    fireEvent.click(trigger());
    fireEvent.click(within(panel()).getByRole('button', { name: 'Nueva obra' }));
    fireEvent.change(screen.getByLabelText('Nombre de la obra'), {
      target: { value: 'Escuela CETIS 112' },
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Crear obra' }));
    });

    expect(screen.getByRole('alert').textContent).toBe('Ya hay una obra con ese nombre.');
    expect((screen.getByLabelText('Nombre de la obra') as HTMLInputElement).value).toBe(
      'Escuela CETIS 112',
    );
  });
});

describe('FirstProject', () => {
  it('says what an obra is for and creates the first one, with no way back', () => {
    const save = vi.fn(async (): Promise<ProjectFormState> => ({ status: 'idle' }));
    render(<FirstProject save={save} />);

    expect(screen.getByRole('heading', { name: 'Da de alta tu obra' })).toBeDefined();
    expect(screen.getByText(/Todo se guarda por obra/)).toBeDefined();
    const create = screen.getByRole('button', { name: 'Crear obra' }) as HTMLButtonElement;
    expect(create.disabled).toBe(true);
    expect(screen.queryByRole('button', { name: 'Cancelar' })).toBeNull();
    // The name is not focused on the page's first paint.
    expect(document.activeElement).not.toBe(screen.getByLabelText('Nombre de la obra'));

    fireEvent.change(screen.getByLabelText('Nombre de la obra'), { target: { value: 'Torre' } });
    expect(create.disabled).toBe(false);
    expect(create.hasAttribute('data-ready')).toBe(true);
  });
});
