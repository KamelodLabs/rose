import type { AnchorHTMLAttributes, ReactNode } from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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

import { ProgramCard, ProgramNotes } from '..';
import type { ChangeState } from '../model/change-state';
import type { ImportPreview, ImportState } from '../model/import-state';
import type { ProgramSummary, ProgramView, RevisionSummary, WorkProgram } from '../model/program';
import { sampleProgram } from './program-fixture';

const check = { periodSums: 'match', largestGap: 0 } as const;

const inForce: RevisionSummary = {
  revision: 2,
  status: 'vigente',
  fileName: 'PROGRAMA DE OBRA.xlsx',
  importedAt: '2026-12-08T02:15:00.000Z',
  startsOn: '2027-01-04',
  activatedAt: '2026-12-08T02:15:00.000Z',
  reason: 'Atraso en cimentación por lluvias',
  check,
};

const original: RevisionSummary = {
  revision: 1,
  status: 'anterior',
  fileName: 'programa v1.xlsx',
  importedAt: '2026-12-01T18:00:00.000Z',
  startsOn: '2027-01-04',
  activatedAt: '2026-12-01T18:00:00.000Z',
  reason: null,
  check: { periodSums: 'absent', largestGap: 0 },
};

const draft: RevisionSummary = {
  revision: 3,
  status: 'borrador',
  fileName: 'programa v3.xlsx',
  importedAt: '2026-12-08T09:00:00.000Z',
  startsOn: null,
  activatedAt: null,
  reason: null,
  check,
};

const general: ProgramSummary = {
  id: '1',
  name: 'Programa general',
  state: 'vigente',
  closing: null,
  revision: 2,
  importedAt: '2026-12-08T02:15:00.000Z',
};

const instalaciones: ProgramSummary = {
  id: '4',
  name: 'Instalaciones',
  state: 'borrador',
  closing: null,
  revision: 1,
  importedAt: '2026-12-07T21:00:00.000Z',
};

/** The obra's general program in view, at `revision` of `revisions`. */
function viewOf(
  revisions: RevisionSummary[],
  revision: RevisionSummary,
  program: WorkProgram = sampleProgram,
  programs: ProgramSummary[] = [general, instalaciones],
): ProgramView {
  return {
    programs,
    currentId: programs[0]?.id ?? null,
    revisions,
    revision: { ...revision, program },
  };
}

/** The obra with two programs, the general one in view at its revision in force. */
const view = viewOf([inForce, original], inForce);

/** Instalaciones in view: a draft that was never in force. */
const firstDraft: RevisionSummary = { ...draft, revision: 1 };
const draftView = viewOf([firstDraft], firstDraft, sampleProgram, [instalaciones, general]);

const empty: ProgramView = { programs: [], currentId: null, revisions: [], revision: null };

const preview: ImportPreview = {
  fileName: 'PROGRAMA DE OBRA.xlsx',
  sheetName: 'Hoja1',
  activities: 15,
  critical: 9,
  totalDays: 200,
  endDay: 196,
  periods: 10,
  cost: 1473711.7267,
  check,
  warnings: [
    {
      level: 'info',
      code: 'duration-vs-bar',
      cell: 'C13',
      message: 'ESTRUCTURAS: la barra cubre 46 días y DURACIÓN dice 47; se usa DURACIÓN.',
    },
  ],
  colors: { execution: '#B8DEAB', float: '#DFA2D7' },
  program: sampleProgram,
  inForce: null,
};

/** The general program in force: its INSTALACIONES end two days sooner, and it has ACABADOS. */
const programInForce: WorkProgram = {
  ...sampleProgram,
  activities: sampleProgram.activities.flatMap((activity) =>
    activity.name === 'INSTALACIONES'
      ? [
          { ...activity, durationDays: 6, plannedProgress: [] },
          { ...activity, id: 'act-04', name: 'ACABADOS', durationDays: 4, plannedProgress: [] },
        ]
      : [activity],
  ),
};

/** The same reading, of an upload that revises the general program in force. */
const revisingPreview: ImportPreview = {
  ...preview,
  inForce: { revision: 2, startsOn: '2027-01-04', program: programInForce },
};

const noUpload = vi.fn();
const noChange = vi.fn();

function renderCard(
  shown: ProgramView,
  actions: { upload?: typeof noUpload; change?: typeof noChange } = {},
) {
  const card = (page: string, next: ProgramView) => (
    <ProgramNotes>
      <ProgramCard
        key={page}
        view={next}
        upload={actions.upload ?? noUpload}
        change={actions.change ?? noChange}
        today="2026-12-08"
      />
    </ProgramNotes>
  );
  const rendered = render(card('page', shown));
  return {
    ...rendered,
    /** Shows `next` as a server action's refresh does: the same page, its data new. */
    refresh: (next: ProgramView) => rendered.rerender(card('page', next)),
    /** Shows `next` as Next does after a move to another address: a new page, the layout kept. */
    moveTo: (next: ProgramView) => rendered.rerender(card('moved', next)),
  };
}

/** An upload that reads as `read` and saves as revision `revision` of program `programId`. */
function uploads(saved: { revision: number; programId: string }, read: ImportPreview = preview) {
  return vi.fn(async (_state: ImportState, data: FormData): Promise<ImportState> =>
    data.get('intent') === 'preview'
      ? { status: 'preview', preview: read }
      : {
          status: 'saved',
          fileName: 'PROGRAMA DE OBRA.xlsx',
          activated: data.get('intent') === 'activate',
          ...saved,
        },
  );
}

/** A change that is made, showing `programId` after it. */
function changes(programId: string | null) {
  return vi.fn(async (_state: ChangeState, data: FormData): Promise<ChangeState> => ({
    status: 'done',
    op: data.get('op') as 'activate',
    programId,
  }));
}

function chooseFile(name = 'PROGRAMA DE OBRA.xlsx') {
  const file = new File(['xlsx'], name);
  fireEvent.change(screen.getByLabelText('Archivo del programa de obra'), {
    target: { files: [file] },
  });
  return file;
}

function currentStep(): string | undefined {
  const steps = within(screen.getByRole('list', { name: 'Pasos' })).getAllByRole('listitem');
  return steps.find((step) => step.getAttribute('aria-current') === 'step')?.textContent ?? '';
}

/** The start date's summary, saying the day it holds. */
function startDate(shown: string, scope: HTMLElement = document.body): HTMLElement {
  return within(scope).getByText(`Inicio: ${shown}.`);
}

/** Moves the start date's month on `months` months and picks `day`, said in full. */
function pickStartDate(day: string, months: number, scope: HTMLElement = document.body) {
  const calendar = within(scope).getByRole('group', { name: 'Fecha de inicio' });
  for (let step = 0; step < months; step += 1) {
    fireEvent.click(within(calendar).getByRole('button', { name: 'Mes siguiente' }));
  }
  fireEvent.click(within(calendar).getByRole('button', { name: day }));
}

/** What activating the upload needs, each with whether it is met. */
function needs(): string[] {
  return within(screen.getByRole('list', { name: 'Para activar' }))
    .getAllByRole('listitem')
    .map((item) => item.textContent ?? '');
}

/** The line under the picker: where the revision in view stands, its number, file and date. */
function revisionLine(revision: number): HTMLElement {
  const line = screen.getByText(new RegExp(`^Revisión ${revision} · `)).parentElement;
  if (!line) throw new Error('no revision line');
  return line;
}

function moreActions(): HTMLElement[] {
  fireEvent.click(screen.getByRole('button', { name: 'Más acciones del programa' }));
  const toggle = screen.getByRole('button', { name: 'Más acciones del programa' });
  const panel = document.getElementById(toggle.getAttribute('aria-controls') ?? '');
  if (!panel) throw new Error('no more actions');
  return within(panel).getAllByRole('button');
}

describe('ProgramCard', () => {
  it('draws the revision in force as a Gantt with its critical path and its history', () => {
    renderCard(view);

    expect(screen.getByRole('heading', { name: 'Programa maestro' })).toBeDefined();
    expect(within(revisionLine(2)).getByText('Vigente')).toBeDefined();
    // "Vigente" once, on the badge; the file under the pointer and in the history.
    expect(revisionLine(2).textContent).toMatch(/^VigenteRevisión 2 · desde /);
    expect(screen.getByText(/^Revisión 2 · /).getAttribute('title')).toBe('PROGRAMA DE OBRA.xlsx');
    const rows = within(
      screen.getByRole('list', { name: 'Actividades del programa' }),
    ).getAllByRole('listitem');
    expect(rows).toHaveLength(3);
    // The red bar and the legend say which are critical; the rows carry no tag of their own.
    expect(screen.queryByText('Crítica')).toBeNull();
    expect(screen.getByText('Ruta crítica (2)')).toBeDefined();
    expect(
      rows.filter((row) => row.getAttribute('aria-label')?.includes('ruta crítica')),
    ).toHaveLength(2);

    expect(screen.getByText('Historial de revisiones (2)')).toBeDefined();
    const [second, first] = within(
      screen.getByRole('list', { name: 'Revisiones del programa' }),
    ).getAllByRole('link');
    expect(second?.getAttribute('href')).toBe('/programa?programa=1&revision=2');
    expect(second?.getAttribute('aria-current')).toBe('page');
    expect(second?.textContent).toContain('Cuadra con las sumas del archivo');
    expect(second?.textContent).toContain('Motivo: Atraso en cimentación por lluvias');
    expect(first?.getAttribute('href')).toBe('/programa?programa=1&revision=1');
    expect(first?.textContent).toContain('Anterior · programa original');
    expect(first?.textContent).toContain('El archivo no trae sumas para comprobar');
  });

  it('shows an activity’s details on keyboard focus', () => {
    renderCard(view);
    const [, , rowInstalaciones] = within(
      screen.getByRole('list', { name: 'Actividades del programa' }),
    ).getAllByRole('listitem');
    if (!rowInstalaciones) throw new Error('missing row');

    fireEvent.focus(rowInstalaciones);

    const tooltip = screen.getByRole('tooltip');
    expect(within(tooltip).getByText('días 31–38 · 8 días')).toBeDefined();
    expect(within(tooltip).getByText('2 días; puede terminar hasta el día 40')).toBeDefined();
    expect(within(tooltip).getByText('100% al día 38')).toBeDefined();
  });

  it('lays the program out like the Excel: percentages on the bars and period sums', () => {
    renderCard(view);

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

  it('says when the program ends: its date and its days once it has a start date, else its day', () => {
    const dated: WorkProgram = {
      ...sampleProgram,
      calendar: { ...sampleProgram.calendar, startsOn: '2027-01-04' },
    };
    const { unmount } = renderCard(viewOf([inForce, original], inForce, dated));
    expect(screen.getByText('Termina el 10 feb 2027 · 38 días')).toBeDefined();
    unmount();

    renderCard(view);
    expect(screen.getByText('Termina el día 38')).toBeDefined();
  });

  it('marks today in a strip of its own over the bars, only while the program runs', () => {
    const running: WorkProgram = {
      ...sampleProgram,
      calendar: { ...sampleProgram.calendar, startsOn: '2026-12-01' },
    };
    const { unmount } = renderCard(viewOf([inForce, original], inForce, running));
    expect(screen.getAllByText('Hoy')).toHaveLength(1);
    unmount();

    // Before it starts (today is 8 Dec) and without a start date, there is no today on it.
    const later: WorkProgram = {
      ...sampleProgram,
      calendar: { ...sampleProgram.calendar, startsOn: '2027-01-04' },
    };
    const { unmount: unmountLater } = renderCard(viewOf([inForce, original], inForce, later));
    expect(screen.queryByText('Hoy')).toBeNull();
    unmountLater();
    renderCard(view);
    expect(screen.queryByText('Hoy')).toBeNull();
  });

  it('makes the obra’s first program in three steps: file, reading and details', async () => {
    const upload = uploads({ revision: 1, programId: '1' });
    const { moveTo } = renderCard(empty, { upload });

    expect(screen.getByText('Primer programa de la obra')).toBeDefined();
    expect(screen.getByText('Arrastra aquí el Excel del programa de obra')).toBeDefined();
    expect(currentStep()).toBe('1Archivo');
    // There is nothing to go back to.
    expect(screen.queryByRole('button', { name: 'Cancelar' })).toBeNull();
    const file = chooseFile();

    expect(
      await screen.findByRole('heading', { name: /Lectura de PROGRAMA DE OBRA\.xlsx/ }),
    ).toBeDefined();
    expect(currentStep()).toBe('2Lectura');
    expect(upload.mock.calls[0]?.[1].get('intent')).toBe('preview');
    const figures = screen.getByRole('list', { name: 'Lo que se leyó' });
    expect(within(figures).getByText('15 actividades')).toBeDefined();
    expect(within(figures).getByText('9 en ruta crítica')).toBeDefined();
    expect(within(figures).getByText('Termina el día 196 de 200, en 10 periodos')).toBeDefined();
    expect(screen.getByText('Las sumas por periodo cuadran con la hoja')).toBeDefined();
    // The notes per cell are folded away until asked for.
    const notes = screen.getByText(/de la lectura$/).closest('details');
    expect(notes?.open).toBe(false);
    expect(screen.getByText(/C13: ESTRUCTURAS/)).toBeDefined();
    // The reading is drawn as the Gantt it will be.
    expect(screen.getByRole('list', { name: 'Actividades del programa' })).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }));

    expect(screen.getByRole('heading', { name: 'Datos del programa' })).toBeDefined();
    expect(currentStep()).toBe('3Datos');
    const name = screen.getByLabelText('Nombre del programa') as HTMLInputElement;
    expect(name.value).toBe('PROGRAMA DE OBRA');
    const activate = screen.getByRole('button', { name: 'Activar programa' });
    expect(activate.hasAttribute('disabled')).toBe(true);
    // Without a date it can only be kept as a draft.
    expect(needs()).toEqual(['Nombre: listo', 'Fecha de inicio: falta']);
    expect(
      screen.getByRole('button', { name: 'Guardar como borrador' }).hasAttribute('disabled'),
    ).toBe(false);
    fireEvent.change(name, { target: { value: '' } });
    expect(screen.getByText('Ponle nombre al programa.')).toBeDefined();
    expect(needs()).toEqual(['Nombre: falta', 'Fecha de inicio: falta']);
    fireEvent.change(name, { target: { value: '  Programa general ' } });
    expect(screen.queryByText('Ponle nombre al programa.')).toBeNull();
    pickStartDate('lunes, 4 de enero de 2027', 1);

    // The month stays open on the day picked, and the summary says when the program ends.
    expect(
      screen
        .getByRole('button', { name: 'lunes, 4 de enero de 2027' })
        .getAttribute('aria-pressed'),
    ).toBe('true');
    expect(startDate('lunes, 4 de enero de 2027')).toBeDefined();
    expect(screen.getByText('Fin: domingo, 18 de julio de 2027.')).toBeDefined();
    expect(screen.getByText('196 días')).toBeDefined();
    // With nothing missing the list goes, and the button is armed.
    expect(screen.queryByRole('list', { name: 'Para activar' })).toBeNull();
    expect(activate.hasAttribute('disabled')).toBe(false);
    await act(async () => {
      fireEvent.click(activate);
    });

    expect(
      await screen.findByText('Revisión 1 activada: desde ahora el avance se mide contra ella.'),
    ).toBeDefined();
    const saved = upload.mock.calls[1]?.[1];
    expect(saved?.get('intent')).toBe('activate');
    expect(saved?.get('programName')).toBe('  Programa general ');
    expect(saved?.get('startsOn')).toBe('2027-01-04');
    expect(saved?.get('programId')).toBeNull();
    expect(saved?.get('file')).toBe(file);
    expect(router.replace).toHaveBeenCalledWith('/programa?programa=1', { scroll: false });

    // At its address the program shows in force, and the line still says what happened.
    await act(async () => {
      moveTo(view);
    });
    expect(within(revisionLine(2)).getByText('Vigente')).toBeDefined();
    expect(
      screen.getByText('Revisión 1 activada: desde ahora el avance se mide contra ella.'),
    ).toBeDefined();
    expect(screen.queryByRole('list', { name: 'Pasos' })).toBeNull();
  });

  it('says the save happened even when the refreshed page no longer holds the upload', async () => {
    const page: { refresh?: (next: ProgramView) => void } = {};
    const upload = vi.fn(async (_state: ImportState, data: FormData): Promise<ImportState> => {
      if (data.get('intent') === 'preview') return { status: 'preview', preview };
      // The server action's refresh lands first: the obra has its program, the upload is gone.
      page.refresh?.(view);
      return {
        status: 'saved',
        fileName: 'PROGRAMA DE OBRA.xlsx',
        revision: 1,
        programId: '1',
        activated: false,
      };
    });
    page.refresh = renderCard(empty, { upload }).refresh;
    chooseFile();
    fireEvent.click(await screen.findByRole('button', { name: 'Continuar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Guardar como borrador' }));

    expect(await screen.findByText('Revisión 1 guardada como borrador.')).toBeDefined();
    expect(router.replace).toHaveBeenCalledWith('/programa?programa=1', { scroll: false });
  });

  it('takes the start date from the file when it has one', async () => {
    const read = {
      ...preview,
      program: {
        ...sampleProgram,
        calendar: { ...sampleProgram.calendar, startsOn: '2027-02-01' },
      },
    };
    renderCard(empty, { upload: uploads({ revision: 1, programId: '1' }, read) });
    chooseFile();
    fireEvent.click(await screen.findByRole('button', { name: 'Continuar' }));

    expect(startDate('lunes, 1 de febrero de 2027')).toBeDefined();
    expect(screen.getByText('Tomada del archivo.')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Activar programa' }).hasAttribute('disabled')).toBe(
      false,
    );
  });

  it('moves the end to stretch the program, and saves the end picked', async () => {
    const read = { ...preview, endDay: 38, totalDays: 40 };
    const upload = uploads({ revision: 1, programId: '1' }, read);
    renderCard(empty, { upload });
    chooseFile();
    fireEvent.click(await screen.findByRole('button', { name: 'Continuar' }));
    pickStartDate('lunes, 4 de enero de 2027', 1);

    const ends = within(screen.getByRole('group', { name: 'Qué fecha eliges' }));
    fireEvent.click(ends.getByRole('button', { name: 'Fin' }));
    fireEvent.click(screen.getByRole('button', { name: '+15 días' }));

    expect(screen.getByText('Fin: jueves, 25 de febrero de 2027.')).toBeDefined();
    expect(screen.getByText('Dura 53 días, 15 días más que el archivo.')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Guardar como borrador' }));

    expect(await screen.findByText('Revisión 1 guardada como borrador.')).toBeDefined();
    const saved = upload.mock.calls[1]?.[1];
    expect(saved?.get('startsOn')).toBe('2027-01-04');
    expect(saved?.get('endDay')).toBe('53');
  });

  it('saves a new revision of the program in force, with why it replaces it', async () => {
    const upload = uploads({ revision: 3, programId: '1' }, revisingPreview);
    renderCard(view, { upload });

    expect(revisionLine(2)).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Subir nueva revisión' }));
    expect(screen.getByText('Nueva revisión de Programa general')).toBeDefined();
    // While the upload is open, the bar keeps only the picker: no revision line, status or tools.
    expect(screen.queryByText(/^Revisión 2 · /)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Subir nueva revisión' })).toBeNull();
    expect(screen.getByText('Arrastra aquí el Excel de la nueva revisión')).toBeDefined();
    chooseFile();
    fireEvent.click(await screen.findByRole('button', { name: 'Continuar' }));

    expect(screen.getByRole('heading', { name: 'Datos de la revisión 3' })).toBeDefined();
    expect(screen.queryByLabelText('Nombre del programa')).toBeNull();
    expect(
      screen.getByText('Contra la revisión vigente (2): termina el día 38, no el 36.'),
    ).toBeDefined();
    expect(screen.getByText('INSTALACIONES termina 2 días después')).toBeDefined();
    expect(screen.getByText('ACABADOS ya no está')).toBeDefined();
    // The date of the revision in force is proposed.
    expect(startDate('lunes, 4 de enero de 2027')).toBeDefined();
    expect(screen.getByText('La de la revisión vigente.')).toBeDefined();
    const activate = screen.getByRole('button', { name: 'Activar revisión 3' });
    expect(activate.hasAttribute('disabled')).toBe(true);
    expect(needs()).toEqual(['Fecha de inicio: listo', 'Motivo del cambio: falta']);
    // A common reason is a click away, and stays editable.
    const rains = screen.getByRole('button', { name: 'Atraso por lluvias' });
    fireEvent.click(rains);
    expect(rains.getAttribute('aria-pressed')).toBe('true');
    expect((screen.getByLabelText('Motivo del cambio') as HTMLTextAreaElement).value).toBe(
      'Atraso por lluvias',
    );
    expect(screen.queryByRole('list', { name: 'Para activar' })).toBeNull();
    fireEvent.click(activate);

    expect(
      await screen.findByText('Revisión 3 activada: desde ahora el avance se mide contra ella.'),
    ).toBeDefined();
    const saved = upload.mock.calls[1]?.[1];
    expect(saved?.get('intent')).toBe('activate');
    expect(saved?.get('programId')).toBe('1');
    expect(saved?.get('programName')).toBeNull();
    expect(saved?.get('reason')).toBe('Atraso por lluvias');
    expect(saved?.get('startsOn')).toBe('2027-01-04');
    expect(router.replace).toHaveBeenCalledWith('/programa?programa=1', { scroll: false });
  });

  it('goes back a step, or to another file, before saving', async () => {
    const upload = uploads({ revision: 3, programId: '1' });
    renderCard(view, { upload });
    fireEvent.click(screen.getByRole('button', { name: 'Subir nueva revisión' }));
    chooseFile();
    fireEvent.click(await screen.findByRole('button', { name: 'Continuar' }));

    fireEvent.click(screen.getByRole('button', { name: 'Atrás' }));
    expect(
      screen.getByRole('heading', { name: /Lectura de PROGRAMA DE OBRA\.xlsx/ }),
    ).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Otro archivo' }));
    expect(currentStep()).toBe('1Archivo');
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));

    // Back to the program, the upload closed.
    expect(screen.queryByRole('list', { name: 'Pasos' })).toBeNull();
    expect(screen.getByRole('list', { name: 'Actividades del programa' })).toBeDefined();
    expect(upload).toHaveBeenCalledOnce();
  });

  it('switches between the obra’s programs from the picker', () => {
    renderCard(view);
    const toggle = screen.getByRole('button', { name: 'Programa en vista: Programa general' });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');

    fireEvent.click(toggle);

    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    const list = screen.getByRole('list', { name: 'Programas de la obra' });
    const [first, second] = within(list).getAllByRole('link');
    expect(first?.getAttribute('href')).toBe('/programa?programa=1');
    expect(first?.getAttribute('aria-current')).toBe('page');
    expect(first?.textContent).toContain('Revisión 2');
    expect(second?.getAttribute('href')).toBe('/programa?programa=4');
    expect(second?.hasAttribute('aria-current')).toBe(false);
    expect(second?.textContent).toContain('Instalaciones');
    expect(second?.textContent).toContain('Borrador');

    // Escape shuts it and gives the focus back to the button.
    fireEvent.keyDown(second!, { key: 'Escape' });
    expect(screen.queryByRole('list', { name: 'Programas de la obra' })).toBeNull();
    expect(document.activeElement).toBe(toggle);
  });

  it('starts a new program from the picker and keeps it as a draft without a date', async () => {
    const upload = uploads({ revision: 1, programId: '7' });
    renderCard(view, { upload });

    fireEvent.click(screen.getByRole('button', { name: 'Programa en vista: Programa general' }));
    fireEvent.click(screen.getByRole('button', { name: 'Nuevo programa' }));
    expect(screen.queryByRole('list', { name: 'Programas de la obra' })).toBeNull();
    expect(screen.getByText('Arrastra aquí el Excel del nuevo programa')).toBeDefined();
    chooseFile('acabados torre.xlsx');
    fireEvent.click(await screen.findByRole('button', { name: 'Continuar' }));

    const name = screen.getByLabelText('Nombre del programa') as HTMLInputElement;
    expect(name.value).toBe('acabados torre');
    fireEvent.change(name, { target: { value: '   ' } });
    const keep = screen.getByRole('button', { name: 'Guardar como borrador' });
    expect(keep.hasAttribute('disabled')).toBe(true);
    expect(screen.getByText('Ponle nombre al programa.')).toBeDefined();
    fireEvent.change(name, { target: { value: 'Acabados' } });
    fireEvent.click(keep);

    expect(await screen.findByText('Revisión 1 guardada como borrador.')).toBeDefined();
    expect(router.replace).toHaveBeenCalledWith('/programa?programa=7', { scroll: false });
    const saved = upload.mock.calls[1]?.[1];
    expect(saved?.get('intent')).toBe('draft');
    expect(saved?.get('programName')).toBe('Acabados');
    expect(saved?.get('programId')).toBeNull();
  });

  it('shows why a file could not be read, and stays on the file', async () => {
    const upload = vi.fn(async (): Promise<ImportState> => ({
      status: 'error',
      message: 'No pudimos abrir el archivo.',
    }));
    renderCard(empty, { upload });

    // The template is offered before a file is chosen, and again beside the reason.
    expect(screen.getByRole('link', { name: 'Descarga la plantilla' }).getAttribute('href')).toBe(
      '/plantilla-programa-de-obra.xlsx',
    );
    chooseFile('notas.txt');

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe(
      'No pudimos abrir el archivo. Descarga la plantilla y copia ahí tu programa.',
    );
    expect(within(alert).getByRole('link').hasAttribute('download')).toBe(true);
    expect(currentStep()).toBe('1Archivo');
  });

  it('shows why a save was refused, keeping the reading', async () => {
    const upload = vi.fn(async (_state: ImportState, data: FormData): Promise<ImportState> =>
      data.get('intent') === 'preview'
        ? { status: 'preview', preview }
        : { status: 'error', message: 'La obra ya tiene un programa «Instalaciones».', preview },
    );
    renderCard(view, { upload });
    fireEvent.click(screen.getByRole('button', { name: 'Programa en vista: Programa general' }));
    fireEvent.click(screen.getByRole('button', { name: 'Nuevo programa' }));
    chooseFile();
    fireEvent.click(await screen.findByRole('button', { name: 'Continuar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Guardar como borrador' }));

    expect((await screen.findByRole('alert')).textContent).toBe(
      'La obra ya tiene un programa «Instalaciones».',
    );
    expect(screen.getByRole('heading', { name: 'Datos del programa' })).toBeDefined();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('activates a program that was never in force, once it has a start date', async () => {
    const change = changes('4');
    renderCard(draftView, { change });

    expect(within(revisionLine(1)).getByText('Borrador')).toBeDefined();
    // A first draft has no revision in force to go back to.
    expect(screen.queryByRole('link', { name: 'Ver la vigente' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Activar' }));

    const panel = screen.getByRole('form', { name: 'Activar el programa' });
    expect(screen.queryByRole('list', { name: 'Actividades del programa' })).not.toBeNull();
    pickStartDate('lunes, 1 de febrero de 2027', 2, panel);
    expect(startDate('lunes, 1 de febrero de 2027', panel)).toBeDefined();
    fireEvent.click(within(panel).getByRole('button', { name: 'Activar' }));

    expect(
      await screen.findByText('Revisión 1 activada: desde ahora el avance se mide contra ella.'),
    ).toBeDefined();
    const sent = change.mock.calls[0]?.[1];
    expect(sent?.get('op')).toBe('activate');
    expect(sent?.get('programId')).toBe('4');
    expect(sent?.get('startsOn')).toBe('2027-02-01');
    expect(router.replace).toHaveBeenCalledWith('/programa?programa=4', { scroll: false });
    expect(screen.queryByRole('form', { name: 'Activar el programa' })).toBeNull();
  });

  it('deletes a program that was never in force', async () => {
    const change = changes(null);
    renderCard(draftView, { change });

    expect(moreActions().map((button) => button.textContent)).toEqual([
      'Cambiar el archivo',
      'Eliminar programa',
    ]);
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar programa' }));
    const panel = screen.getByRole('form', { name: 'Eliminar Instalaciones' });
    expect(within(panel).getByText(/Nunca estuvo vigente/)).toBeDefined();
    fireEvent.click(within(panel).getByRole('button', { name: 'Eliminar programa' }));

    expect(await screen.findByText('Programa eliminado.')).toBeDefined();
    expect(change.mock.calls[0]?.[1].get('op')).toBe('delete');
    expect(router.replace).toHaveBeenCalledWith('/programa', { scroll: false });
  });

  it('closes a program in force, saying why, and stays on it', async () => {
    const change = changes('1');
    renderCard(view, { change });

    expect(moreActions().map((button) => button.textContent)).toEqual(['Cerrar programa']);
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar programa' }));
    const panel = screen.getByRole('form', { name: 'Cerrar Programa general' });
    // While a change is open, the bar's actions wait.
    expect(
      screen.getByRole('button', { name: 'Subir nueva revisión' }).hasAttribute('disabled'),
    ).toBe(true);
    fireEvent.click(within(panel).getByLabelText(/Sin efecto/));
    fireEvent.click(within(panel).getByRole('button', { name: 'Cerrar programa' }));

    expect(await screen.findByText('Programa cerrado.')).toBeDefined();
    expect(change.mock.calls[0]?.[1].get('closing')).toBe('sin-efecto');
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('shows why a change was refused', async () => {
    const change = vi.fn(async (): Promise<ChangeState> => ({
      status: 'error',
      message: 'Antes de cerrarlo, activa o descarta su borrador.',
    }));
    renderCard(view, { change });
    moreActions();
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar programa' }));
    fireEvent.click(
      within(screen.getByRole('form', { name: 'Cerrar Programa general' })).getByRole('button', {
        name: 'Cerrar programa',
      }),
    );

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Antes de cerrarlo, activa o descarta su borrador.',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('form', { name: 'Cerrar Programa general' })).toBeNull();
  });

  it('discards the draft in view, even as the page moves back to the revision in force', async () => {
    const withDraft = viewOf([draft, inForce, original], draft);
    const page: { refresh?: (next: ProgramView) => void } = {};
    const change = vi.fn(async (_state: ChangeState, data: FormData): Promise<ChangeState> => {
      page.refresh?.(view);
      return { status: 'done', op: data.get('op') as 'discard', programId: '1' };
    });
    page.refresh = renderCard(withDraft, { change }).refresh;

    moreActions();
    fireEvent.click(screen.getByRole('button', { name: 'Descartar borrador' }));
    const panel = screen.getByRole('form', { name: 'Descartar el borrador (revisión 3)' });
    fireEvent.click(within(panel).getByRole('button', { name: 'Descartar borrador' }));

    expect(await screen.findByText('Borrador descartado.')).toBeDefined();
    expect(router.replace).toHaveBeenCalledWith('/programa?programa=1', { scroll: false });
    // The refresh is a transition inside the action: it may land just after the note.
    await waitFor(() => expect(within(revisionLine(2)).getByText('Vigente')).toBeDefined());
  });

  it('points at a pending draft from the revision in force, and back', () => {
    const { unmount } = renderCard(viewOf([draft, inForce, original], inForce));

    expect(screen.getByText(/Hay un borrador pendiente: revisión 3/)).toBeDefined();
    expect(screen.getByRole('link', { name: 'Ver el borrador' }).getAttribute('href')).toBe(
      '/programa?programa=1&revision=3',
    );
    // A program with a draft pending is not closed until the draft is resolved.
    expect(screen.queryByRole('button', { name: 'Más acciones del programa' })).toBeNull();
    unmount();

    renderCard(viewOf([draft, inForce, original], draft));
    expect(within(revisionLine(3)).getByText('Borrador')).toBeDefined();
    expect(screen.getByRole('link', { name: 'Ver la vigente' }).getAttribute('href')).toBe(
      '/programa?programa=1',
    );
    expect(screen.getByRole('button', { name: 'Activar revisión 3' })).toBeDefined();
    expect(moreActions().map((button) => button.textContent)).toEqual(['Descartar borrador']);
  });

  it('offers nothing over an earlier revision or a closed program', () => {
    const { unmount } = renderCard(viewOf([inForce, original], original));
    expect(within(revisionLine(1)).getByText('Anterior')).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Subir nueva revisión' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Ver la vigente' })).toBeDefined();
    unmount();

    // Closed, the program keeps its last revision in force, read only.
    const closed: ProgramSummary = { ...general, state: 'cerrado', closing: 'concluido' };
    renderCard(viewOf([inForce, original], inForce, sampleProgram, [closed, instalaciones]));
    expect(within(revisionLine(2)).getByText('Cerrado · concluido')).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Subir nueva revisión' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Más acciones del programa' })).toBeNull();
  });
});
