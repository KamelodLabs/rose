import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EvidenceBoard } from '../components/evidence-board';
import { SEAL_MS, SENDING_MS } from '../lib/grain-report';
import type { ActivityChoice, Issue, IssueFormState, ReportAction } from '../model/issue';
import { sampleEvent, sampleIssue, samplePhoto } from './issue-fixture';

const TODAY = '2026-12-10';

const activities: ActivityChoice[] = [
  { program: 'Programa general', name: 'Colado de losa N3', critical: true, underWay: true },
  { program: 'Programa general', name: 'Muros N2', critical: false, underWay: true },
  { program: 'Programa general', name: 'Acabados', critical: false, underWay: false },
];

function board(
  issues: Issue[] = [],
  report: ReportAction = vi.fn(),
  change: ReportAction = vi.fn(),
) {
  return render(
    <EvidenceBoard
      projectName="Torre Alba"
      issues={issues}
      activities={activities}
      today={TODAY}
      report={report}
      change={change}
    />,
  );
}

function photoInput(): HTMLInputElement {
  const input = document.querySelector<HTMLInputElement>('input[type="file"]');
  if (!input) throw new Error('no photo input');
  return input;
}

function pick(files: File[]) {
  fireEvent.change(photoInput(), { target: { files } });
}

const grieta = () => new File([new Uint8Array([0xff, 0xd8])], 'grieta.jpg', { type: 'image/jpeg' });

/** Photos dragged over the page, or no longer. */
function drag(type: 'dragover' | 'dragleave') {
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.assign(event, { dataTransfer: { types: ['Files'], files: [] }, relatedTarget: null });
  act(() => {
    window.dispatchEvent(event);
  });
}

/** Fills what reporting needs: a photo, its title, where and its kind. */
function fillReport() {
  pick([grieta()]);
  fireEvent.change(screen.getByLabelText('Título'), { target: { value: 'Fuga' } });
  fireEvent.change(screen.getByLabelText('Dónde'), { target: { value: 'Sótano' } });
  fireEvent.change(screen.getByLabelText('Tipo'), { target: { value: 'quality' } });
}

function missing(label: string): string[] {
  const list = screen.queryByRole('list', { name: label });
  if (!list) return [];
  return within(list)
    .getAllByRole('listitem')
    .filter((item) => item.textContent?.endsWith(': falta'))
    .map((item) => item.textContent?.replace(': falta', '') ?? '');
}

beforeEach(() => {
  let made = 0;
  vi.stubGlobal(
    'URL',
    Object.assign(URL, {
      createObjectURL: vi.fn(() => `blob:foto-${(made += 1)}`),
      revokeObjectURL: vi.fn(),
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Evidencia without incidencias', () => {
  it('calls to report the first one under the scene', () => {
    board();
    expect(
      screen.getByRole('heading', { name: 'Aún no hay incidencias en Torre Alba' }),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: /Reportar incidencia/ })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Por resolver' })).toBeNull();
  });

  it('opens the report from its button or with N', () => {
    board();
    fireEvent.keyDown(window, { key: 'n' });
    expect(screen.getByRole('form', { name: 'Nueva incidencia INC-001' })).toBeTruthy();
    expect(missing('Para reportar')).toEqual(['Foto', 'Título', 'Dónde', 'Tipo']);
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('form', { name: /Nueva incidencia/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Reportar incidencia/ }));
    expect(screen.getByRole('form', { name: /Nueva incidencia/ })).toBeTruthy();
  });

  it('says photos dragged over the page can be dropped to report', () => {
    board();
    drag('dragover');
    expect(screen.getByText('Suelta las fotos para reportar la primera con ellas.')).toBeTruthy();
    drag('dragleave');
    expect(screen.queryByText(/Suelta las fotos/)).toBeNull();
  });

  it('opens the report with the photos pasted on the page', () => {
    board();
    const paste = new Event('paste', { bubbles: true });
    Object.assign(paste, { clipboardData: { files: [grieta()] } });
    act(() => {
      window.dispatchEvent(paste);
    });
    expect(screen.getByRole('button', { name: 'Quitar grieta.jpg' })).toBeTruthy();
  });
});

describe('reporting an incidencia', () => {
  it('arms once it has a photo, its title, where and its kind, and sends them stamped', async () => {
    const report = vi.fn<ReportAction>(async () => ({ status: 'saved', id: 'nueva', number: 1 }));
    board([], report);
    fireEvent.click(screen.getByRole('button', { name: /Reportar incidencia/ }));
    const send = screen.getByRole('button', { name: /Reportar$/ }) as HTMLButtonElement;
    expect(send.disabled).toBe(true);

    pick([grieta(), new File(['<svg/>'], 'plano.svg', { type: 'image/svg+xml' })]);
    expect(screen.getByRole('button', { name: 'Quitar grieta.jpg' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Quitar plano.svg' })).toBeNull();
    expect(screen.getByRole('img', { name: 'grieta.jpg' })).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Título'), {
      target: { value: 'Grieta en la columna C-4' },
    });
    fireEvent.change(screen.getByLabelText('Dónde'), { target: { value: 'Nivel 3' } });
    fireEvent.change(screen.getByLabelText('Tipo'), { target: { value: 'safety' } });
    fireEvent.change(screen.getByLabelText('Prioridad'), { target: { value: 'critical' } });
    fireEvent.click(screen.getByRole('button', { name: /Actividad del programa/ }));
    const underWay = screen.getByRole('group', { name: 'En curso hoy' });
    fireEvent.click(within(underWay).getByRole('option', { name: 'Colado de losa N3' }));
    expect(
      screen.getByRole('button', { name: 'Actividad del programa Colado de losa N3' }),
    ).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Fecha límite'), { target: { value: '2026-12-11' } });
    fireEvent.change(screen.getByLabelText('Comentarios'), {
      target: { value: 'Se avisó al residente.' },
    });
    expect(missing('Para reportar')).toEqual([]);
    expect(send.disabled).toBe(false);

    await act(async () => {
      fireEvent.click(send);
    });
    expect(report).toHaveBeenCalledTimes(1);
    const data = report.mock.calls[0]?.[1] as FormData;
    expect(
      Object.fromEntries([...data.entries()].filter(([, value]) => typeof value === 'string')),
    ).toMatchObject({
      title: 'Grieta en la columna C-4',
      place: 'Nivel 3',
      kind: 'safety',
      priority: 'critical',
      activityProgram: 'Programa general',
      activityName: 'Colado de losa N3',
      dueOn: '2026-12-11',
      note: 'Se avisó al residente.',
    });
    expect(data.get('id')).toMatch(/^[0-9a-f-]{36}$/);
    expect(data.get('capturedAt')).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect((data.get('photo') as File).name).toBe('grieta.jpg');
    // Saved, the report closes (at once under reduced motion) and the page refreshes with it.
    expect(screen.queryByRole('form', { name: /Nueva incidencia/ })).toBeNull();
  });

  it("draws the obra's depth while it sends, then seals the report with its code and closes", async () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
    );
    vi.useFakeTimers();
    try {
      const report = vi.fn<ReportAction>(async () => ({ status: 'saved', id: 'nueva', number: 4 }));
      board([], report);
      fireEvent.click(screen.getByRole('button', { name: /Reportar incidencia/ }));
      fillReport();
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /Reportar$/ }));
      });
      // Saved at once, it still shows sending until the scene has toured the obra.
      expect(screen.getByRole('form', { name: 'Nueva incidencia INC-004' })).toBeTruthy();
      expect(screen.queryByText('INC-004 reportada')).toBeNull();
      expect(
        (screen.getByRole('button', { name: /Guardando/ }) as HTMLButtonElement).disabled,
      ).toBe(true);
      act(() => {
        vi.advanceTimersByTime(SENDING_MS);
      });
      expect(screen.getByText('INC-004 reportada').closest('[role="status"]')).not.toBeNull();
      expect(screen.getByRole('form', { name: 'Nueva incidencia INC-004' })).toBeTruthy();
      expect(screen.queryByRole('button', { name: /Reportar$|Guardando/ })).toBeNull();
      act(() => {
        vi.advanceTimersByTime(SEAL_MS);
      });
      expect(screen.queryByRole('form', { name: /Nueva incidencia/ })).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('says why the report was not saved and keeps what was typed', async () => {
    const report = vi.fn<ReportAction>(async (): Promise<IssueFormState> => ({
      status: 'error',
      message: 'Escribe qué pasó.',
    }));
    board([], report);
    fireEvent.click(screen.getByRole('button', { name: /Reportar incidencia/ }));
    fillReport();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Reportar$/ }));
    });
    expect(screen.getByRole('alert').textContent).toBe('Escribe qué pasó.');
    expect((screen.getByLabelText('Dónde') as HTMLInputElement).value).toBe('Sótano');
  });

  it('stamps where the device is, or says why it cannot', () => {
    board();
    fireEvent.click(screen.getByRole('button', { name: /Reportar incidencia/ }));
    expect(screen.getByText(/^Sin ubicación/)).toBeTruthy();
  });

  it('takes the next code of the obra and lights the photos while photos are dragged', () => {
    board([sampleIssue(1), sampleIssue(7)]);
    fireEvent.click(screen.getAllByRole('button', { name: /Reportar incidencia/ })[0]!);
    expect(screen.getByRole('form', { name: 'Nueva incidencia INC-008' })).toBeTruthy();
    expect(screen.getByText('Agrega fotos de la incidencia')).toBeTruthy();
    drag('dragover');
    expect(screen.getByText('Suéltalas para agregarlas')).toBeTruthy();
    drag('dragleave');
    expect(screen.getByText('Agrega fotos de la incidencia')).toBeTruthy();
  });

  it('goes from the title to where with Enter', () => {
    board();
    fireEvent.click(screen.getByRole('button', { name: /Reportar incidencia/ }));
    const title = screen.getByLabelText('Título');
    fireEvent.change(title, { target: { value: 'Fisura\nen losa' } });
    expect((title as HTMLTextAreaElement).value).toBe('Fisura en losa');
    fireEvent.keyDown(title, { key: 'Enter' });
    expect(document.activeElement).toBe(screen.getByLabelText('Dónde'));
  });
});

/** Opens an incidencia's detail beside the list, by its code, as a press on its card does. */
function openIssue(code: string): HTMLElement {
  fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${code}`) }));
  return screen.getByRole('dialog', { name: new RegExp(`^${code}:`) });
}

/** An incidencia with two notes: the first left with the brush on its photo, the other not. */
const markedIssue = sampleIssue(2, {
  events: [
    sampleIssue(2).events[0]!,
    sampleEvent('note', '2026-12-10T16:30:00.000Z', {
      id: 'nota-marcada',
      note: 'La grieta llega hasta aquí\n- Medir el ancho',
      mark: {
        photoId: '00000000-0000-4000-8000-000000000002',
        ink: 'racing',
        aspect: 4 / 3,
        strokes: [
          [
            [0.2, 0.3],
            [0.5, 0.6],
          ],
        ],
      },
    }),
    sampleEvent('note', '2026-12-10T17:00:00.000Z', { note: 'Se avisó al residente' }),
  ],
});

const saved: IssueFormState = {
  status: 'saved',
  id: '00000000-0000-4000-8000-000000000002',
  number: 2,
};

describe('the list of incidencias', () => {
  const critical = sampleIssue(1, { priority: 'critical', dueOn: '2026-12-09', place: 'Losa N3' });
  const attended = sampleIssue(2, {
    status: 'attending',
    assignee: 'Ing. Ramírez',
    events: [sampleIssue(2).events[0]!, sampleEvent('attending', '2026-12-10T16:00:00.000Z')],
  });
  const closed = sampleIssue(3, {
    status: 'closed',
    events: [
      sampleIssue(3).events[0]!,
      sampleEvent('closed', '2026-12-10T17:00:00.000Z', {
        note: 'Se resanó',
        photos: [samplePhoto('00000000-0000-4000-8000-0000000000c1', 'quedo.jpg')],
      }),
    ],
  });

  it('counts what is still to solve, critical, late and closed', () => {
    board([critical, attended, closed]);
    const header = screen.getByText(/por resolver/).closest('p');
    expect(header?.textContent).toBe('2 por resolver·1 crítica·1 vencida·1 cerrada');
  });

  it('lists what is still to solve, critical first, and folds the closed ones', () => {
    board([attended, closed, critical]);
    const [open] = screen
      .getAllByRole('list')
      .filter((list) => list.classList.contains('issue-list'));
    const codes = within(open!)
      .getAllByText(/^INC-/)
      .map((code) => code.textContent);
    expect(codes).toEqual(['INC-001', 'INC-002']);
    expect(screen.getByText('Cerradas · 1')).toBeTruthy();
    expect(within(open!).getByText('Venció ayer')).toBeTruthy();
  });

  it('shows each card with its first photo, kind, title and the first line of its comments', () => {
    const [reported] = sampleIssue(4).events;
    board([
      sampleIssue(4, {
        kind: 'material',
        events: [
          {
            ...reported!,
            note: 'No llegó el acero.\nSe pidió ayer.',
            photos: [
              samplePhoto('00000000-0000-4000-8000-0000000000a1', 'patio.jpg'),
              samplePhoto('00000000-0000-4000-8000-0000000000a2', 'camion.jpg'),
            ],
          },
        ],
      }),
    ]);
    const toggle = screen.getByRole('button', { name: /^INC-004/ });
    expect(toggle.hasAttribute('aria-current')).toBe(false);
    expect(
      screen.getByRole('button', { name: 'Vistazo a INC-004' }).getAttribute('aria-expanded'),
    ).toBe('false');
    expect(within(toggle).getByText('Material')).toBeTruthy();
    expect(within(toggle).getByText('No llegó el acero.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Ver 2 fotos de INC-004' })).toBeTruthy();
  });

  it('glances at a card in place from its chevron, its cover stepping away for the photos', () => {
    board([attended]);
    const cover = screen.getByRole('button', { name: 'Ver 1 foto de INC-002' });
    const peek = screen.getByRole('button', { name: 'Vistazo a INC-002' });
    expect(cover.hasAttribute('inert')).toBe(false);
    fireEvent.click(peek);
    expect(peek.getAttribute('aria-expanded')).toBe('true');
    const card = peek.closest('li')!;
    expect(within(card).getByText('Ing. Ramírez', { selector: 'dd' })).toBeTruthy();
    expect(within(card).getByRole('button', { name: 'Ver grieta.jpg' })).toBeTruthy();
    expect(within(card).queryByRole('group', { name: 'Acciones' })).toBeNull();
    expect(cover.hasAttribute('inert')).toBe(true);
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(within(card).getByRole('button', { name: 'Abrir detalle' }));
    expect(screen.getByRole('dialog', { name: 'INC-002: Grieta 2' })).toBeTruthy();
  });

  it('glances at the last note left, with its mark', () => {
    board([markedIssue]);
    fireEvent.click(screen.getByRole('button', { name: 'Vistazo a INC-002' }));
    const last = screen.getByRole('list', { name: 'Última nota' });
    expect(last.textContent).toContain('Última nota');
    expect(last.textContent).toContain('Se avisó al residente');
    expect(screen.getByRole('button', { name: 'Ver grieta.jpg, 1 marca' })).toBeTruthy();
  });

  it('opens the detail beside the list on a press of the card, swaps it, and closes it', () => {
    board([critical, attended]);
    const first = screen.getByRole('button', { name: /^INC-001/ });
    const panel = openIssue('INC-001');
    const title = within(panel).getByRole('heading', { level: 2 });
    expect(title.textContent).toBe('INC-001: Grieta 1');
    expect(document.activeElement).toBe(title);
    expect(first.getAttribute('aria-current')).toBe('true');
    expect(first.closest('li')?.hasAttribute('data-selected')).toBe(true);
    const swapped = openIssue('INC-002');
    expect(within(swapped).getByText('Ing. Ramírez', { selector: 'dd' })).toBeTruthy();
    expect(first.hasAttribute('aria-current')).toBe(false);
    const second = screen.getByRole('button', { name: /^INC-002/ });
    fireEvent.click(second);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(second);
  });

  it('closes the detail with its button or Esc, back on its card', () => {
    board([attended]);
    openIssue('INC-002');
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar detalle' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    openIssue('INC-002');
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: /^INC-002/ }));
  });

  it('gives the detail’s place to the report', () => {
    board([attended]);
    openIssue('INC-002');
    fireEvent.click(screen.getByRole('button', { name: /Reportar incidencia/ }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('form', { name: 'Nueva incidencia INC-003' })).toBeTruthy();
  });

  it('offers what each state allows', () => {
    board([critical, attended, closed]);
    const actions = ['INC-001', 'INC-002', 'INC-003'].map((code) =>
      within(within(openIssue(code)).getByRole('group', { name: 'Acciones' }))
        .getAllByRole('button')
        .map((button) => button.textContent),
    );
    expect(actions).toEqual([['Atender', 'Cerrar'], ['Cerrar'], ['Reabrir']]);
  });

  it('closes only with a photo of how it was left', () => {
    board([attended]);
    openIssue('INC-002');
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }));
    const form = screen.getByRole('form', { name: 'Cerrar INC-002' });
    const close = within(form).getByRole('button', {
      name: /Cerrar incidencia/,
    }) as HTMLButtonElement;
    expect(close.disabled).toBe(true);
    pick([grieta()]);
    expect(close.disabled).toBe(false);
  });

  it('reopens saying why, a reason a click away', () => {
    board([closed]);
    openIssue('INC-003');
    fireEvent.click(screen.getByRole('button', { name: 'Reabrir' }));
    const form = screen.getByRole('form', { name: 'Reabrir INC-003' });
    const reopen = within(form).getByRole('button', { name: /^Reabrir/ }) as HTMLButtonElement;
    expect(reopen.disabled).toBe(true);
    fireEvent.click(within(form).getByRole('button', { name: 'Volvió a aparecer' }));
    expect((within(form).getByLabelText('Por qué se reabre') as HTMLTextAreaElement).value).toBe(
      'Volvió a aparecer',
    );
    expect(reopen.disabled).toBe(false);
  });

  it('heads the detail with the report’s comments, not repeated in the history', () => {
    const [reported] = sampleIssue(1).events;
    board([
      sampleIssue(1, {
        events: [{ ...reported!, note: 'Se avisó al residente.\nYa tenía fisuras.' }],
      }),
    ]);
    const card = openIssue('INC-001');
    const lead = card.querySelector('.issue__lead');
    expect(lead?.textContent).toBe('Comentarios: Se avisó al residente.\nYa tenía fisuras.');
    const history = within(card).getByRole('list', { name: 'Historial' });
    expect(within(history).queryByText(/Se avisó al residente/)).toBeNull();
  });

  it('keeps the history, with the photos of a closing', () => {
    board([closed]);
    const card = openIssue('INC-003');
    const history = within(card).getByRole('list', { name: 'Historial' });
    expect(within(history).getByText('Reportada')).toBeTruthy();
    expect(within(history).getByText('Cerrada')).toBeTruthy();
    expect(within(history).getByText('Se resanó')).toBeTruthy();
    expect(within(history).getByRole('button', { name: 'Ver quedo.jpg' })).toBeTruthy();
  });
});

describe('the photos’ inspector', () => {
  const closed = sampleIssue(3, {
    status: 'closed',
    events: [
      sampleIssue(3).events[0]!,
      sampleEvent('closed', '2026-12-10T17:00:00.000Z', {
        photos: [samplePhoto('00000000-0000-4000-8000-0000000000c1', 'quedo.jpg')],
      }),
    ],
  });

  it('opens on the photo pressed and goes through every photo of the incidencia', () => {
    board([closed]);
    fireEvent.click(screen.getByRole('button', { name: 'Ver 2 fotos de INC-003' }));
    const inspector = screen.getByRole('dialog', { name: 'Fotos de INC-003' });
    expect(inspector.textContent).toContain('1 de 2');
    expect(within(inspector).getByText(/^Reportada · Hoy/, { selector: 'p' })).toBeTruthy();
    fireEvent.keyDown(inspector, { key: 'ArrowRight' });
    expect(inspector.textContent).toContain('2 de 2');
    expect(within(inspector).getByText(/^Cerrada · Hoy/, { selector: 'p' })).toBeTruthy();
    expect(
      within(inspector)
        .getByRole('button', { name: 'Foto 2 de 2: quedo.jpg' })
        .getAttribute('aria-current'),
    ).toBe('true');
    fireEvent.click(within(inspector).getByRole('button', { name: 'Foto anterior' }));
    expect(inspector.textContent).toContain('1 de 2');
  });

  it('says what each photo is and offers it whole', () => {
    board([closed]);
    const card = openIssue('INC-003');
    fireEvent.click(within(card).getByRole('button', { name: 'Ver quedo.jpg' }));
    const inspector = screen.getByRole('dialog', { name: 'Fotos de INC-003' });
    const data = within(inspector).getByRole('complementary', { name: 'Datos de la foto' });
    const toggle = within(inspector).getByRole('button', { name: 'Datos de la foto' });
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    expect(data.hasAttribute('data-open')).toBe(false);
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    expect(data.hasAttribute('data-open')).toBe(true);
    expect(within(data).getByText('a'.repeat(64))).toBeTruthy();
    expect(within(data).getByText(/^quedo\.jpg · 2\.3 MB$/)).toBeTruthy();
    expect(
      within(inspector).getByRole('link', { name: 'Descargar quedo.jpg' }).getAttribute('href'),
    ).toBe('/evidencia/foto/00000000-0000-4000-8000-0000000000c1');
  });

  it('closes with its button or Esc', async () => {
    vi.useFakeTimers();
    try {
      board([closed]);
      fireEvent.click(screen.getByRole('button', { name: 'Ver 2 fotos de INC-003' }));
      fireEvent.click(screen.getByRole('button', { name: 'Cerrar fotos' }));
      await act(async () => {
        await vi.runAllTimersAsync();
      });
      expect(screen.queryByRole('dialog')).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: 'Ver 2 fotos de INC-003' }));
      fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }));
      await act(async () => {
        await vi.runAllTimersAsync();
      });
      expect(screen.queryByRole('dialog')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('the notes of an incidencia', () => {
  const open = sampleIssue(2);

  function noteInput(line = 1): HTMLTextAreaElement {
    return screen.getByLabelText(line === 1 ? 'Nota' : `Nota, línea ${line}`);
  }

  function written(): string {
    const input = document.querySelector<HTMLInputElement>('input[name="note"]');
    return input?.value ?? '';
  }

  it('writes a note in blocks: Enter makes the next one, a Markdown mark its kind', () => {
    board([open]);
    openIssue('INC-002');
    fireEvent.change(noteInput(), { target: { value: 'Pendientes' } });
    fireEvent.keyDown(noteInput(), { key: 'Enter' });
    fireEvent.change(noteInput(2), { target: { value: '- ' } });
    expect(noteInput(2).closest('.note-block')?.getAttribute('data-kind')).toBe('bullet');
    fireEvent.change(noteInput(2), { target: { value: 'Cotizar acero' } });
    fireEvent.keyDown(noteInput(2), { key: 'Enter' });
    fireEvent.change(noteInput(3), { target: { value: 'Avisar al residente' } });
    expect(written()).toBe('Pendientes\n- Cotizar acero\n- Avisar al residente');
  });

  it('turns a block into the kind picked after a /', () => {
    board([open]);
    openIssue('INC-002');
    fireEvent.change(noteInput(), { target: { value: '/' } });
    const menu = screen.getByRole('listbox', { name: 'Tipo de bloque' });
    expect(within(menu).getAllByRole('option')).toHaveLength(5);
    fireEvent.change(noteInput(), { target: { value: '/tit' } });
    expect(
      within(screen.getByRole('listbox', { name: 'Tipo de bloque' }))
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(['TTítulo#']);
    fireEvent.keyDown(noteInput(), { key: 'Enter' });
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(noteInput().value).toBe('');
    expect(noteInput().closest('.note-block')?.getAttribute('data-kind')).toBe('heading');
  });

  it('opens the / menu over the line when there is no room under it', () => {
    board([open]);
    openIssue('INC-002');
    fireEvent.change(noteInput(), { target: { value: '/' } });
    expect(screen.getByRole('listbox', { name: 'Tipo de bloque' }).hasAttribute('data-up')).toBe(
      false,
    );
    fireEvent.change(noteInput(), { target: { value: '' } });
    const low = window.innerHeight - 40;
    vi.spyOn(noteInput(), 'getBoundingClientRect').mockReturnValue(
      DOMRect.fromRect({ x: 0, y: low - 24, width: 600, height: 24 }),
    );
    fireEvent.change(noteInput(), { target: { value: '/' } });
    expect(screen.getByRole('listbox', { name: 'Tipo de bloque' }).hasAttribute('data-up')).toBe(
      true,
    );
  });

  it('saves the note as a record of the incidencia', async () => {
    const change = vi.fn<ReportAction>(async () => saved);
    board([open], vi.fn(), change);
    openIssue('INC-002');
    const save = () => screen.queryByRole('button', { name: /Guardar nota/ });
    expect(save()).toBeNull();
    fireEvent.change(noteInput(), { target: { value: 'Se llamó al proveedor' } });
    await act(async () => {
      fireEvent.click(save()!);
    });
    expect(change).toHaveBeenCalledOnce();
    const data = change.mock.calls[0]![1];
    expect(data.get('change')).toBe('note');
    expect(data.get('issueId')).toBe(open.id);
    expect(data.get('note')).toBe('Se llamó al proveedor');
    expect(String(data.get('eventId'))).toMatch(/^[0-9a-f-]{36}$/);
    expect(noteInput().value).toBe('');
  });

  it('shows the notes left in their blocks, apart from the history', () => {
    board([
      sampleIssue(2, {
        events: [
          sampleIssue(2).events[0]!,
          sampleEvent('note', '2026-12-10T16:30:00.000Z', {
            note: '# Pendientes\n- Cotizar\n- Avisar\n> Llega el lunes',
          }),
        ],
      }),
    ]);
    expect(screen.getByRole('button', { name: /^INC-002/ }).textContent).toContain('1 nota');
    const card = openIssue('INC-002');
    const notes = within(card).getByRole('region', { name: 'Notas' });
    expect(within(notes).getByText('Pendientes', { selector: 'p' })).toBeTruthy();
    expect(
      within(notes)
        .getAllByRole('listitem')
        .filter((item) => item.tagName === 'LI' && !item.classList.contains('note'))
        .map((item) => item.textContent),
    ).toEqual(['Cotizar', 'Avisar']);
    expect(within(notes).getByText('Llega el lunes').tagName).toBe('BLOCKQUOTE');
    const history = within(card).getByRole('list', { name: 'Historial' });
    expect(within(history).queryByText('Nota')).toBeNull();
    expect(within(history).getAllByRole('listitem')).toHaveLength(1);
  });
});

describe('marks on the photos', () => {
  const photoId = '00000000-0000-4000-8000-000000000002';

  function threadOf(panel: HTMLElement): HTMLElement[] {
    const notes = within(panel).getByRole('region', { name: 'Notas' });
    return within(notes)
      .getAllByRole('listitem')
      .filter((item) => item.classList.contains('note'));
  }

  it('leads a marked note with its mark, numbered in its ink, and opens the inspector on it', () => {
    board([markedIssue]);
    const panel = openIssue('INC-002');
    const [marked, plain] = threadOf(panel);
    expect(marked!.getAttribute('data-ink')).toBe('racing');
    expect(marked!.querySelector('.note__dot')?.textContent).toBe('1');
    expect(plain!.hasAttribute('data-ink')).toBe(false);
    expect(plain!.querySelector('.note__dot')?.textContent).toBe('');
    const crop = within(marked!).getByRole('button', { name: 'Ver la marca 1 en grieta.jpg' });
    expect(crop.getAttribute('data-crop')).toMatch(/^[\d.]+ [\d.]+ [\d.]+ [\d.]+$/);
    fireEvent.click(crop);
    const inspector = screen.getByRole('dialog', { name: 'Fotos de INC-002' });
    const pin = within(inspector).getByRole('button', {
      name: 'Marca 1: La grieta llega hasta aquí',
    });
    expect(pin.getAttribute('data-look')).toBe('focus');
    expect(pin.getAttribute('aria-expanded')).toBe('true');
    const note = within(inspector).getByRole('note', { name: 'Nota de la marca 1' });
    expect(note.textContent).toContain('Medir el ancho');
    fireEvent.click(pin);
    expect(within(inspector).queryByRole('note')).toBeNull();
    fireEvent.keyDown(inspector, { key: 'm' });
    expect(within(inspector).queryByRole('button', { name: /^Marca 1/ })).toBeNull();
  });

  it('brings a note into view from its pin on the detail’s photo', () => {
    board([markedIssue]);
    const panel = openIssue('INC-002');
    const [marked] = threadOf(panel);
    const scroll = vi.fn();
    marked!.scrollIntoView = scroll;
    fireEvent.click(within(panel).getByRole('button', { name: /^Marca 1:/ }));
    expect(scroll).toHaveBeenCalledWith({ block: 'center', behavior: 'auto' });
  });

  it('draws a mark on the photo with the brush and leaves its note with it', async () => {
    const change = vi.fn<ReportAction>(async () => saved);
    board([markedIssue], vi.fn(), change);
    fireEvent.click(screen.getByRole('button', { name: 'Ver 1 foto de INC-002' }));
    const inspector = screen.getByRole('dialog', { name: 'Fotos de INC-002' });
    const brush = within(inspector).getByRole('button', { name: 'Señalar' });
    fireEvent.click(brush);
    expect(brush.getAttribute('aria-pressed')).toBe('true');
    const form = within(inspector).getByRole('form', { name: 'Señalar en grieta.jpg' });
    const save = within(form).getByRole('button', { name: /Guardar nota/ }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    expect(missing('Para guardar')).toEqual(['Un trazo en la foto', 'Qué señalas']);

    const surface = inspector.querySelector<HTMLElement>('.mark-surface')!;
    vi.spyOn(surface, 'getBoundingClientRect').mockReturnValue(
      DOMRect.fromRect({ x: 100, y: 50, width: 400, height: 300 }),
    );
    const stroke = () => {
      fireEvent.pointerDown(surface, { clientX: 140, clientY: 80, pointerId: 1, button: 0 });
      fireEvent.pointerMove(surface, { clientX: 300, clientY: 200, pointerId: 1 });
      fireEvent.pointerUp(surface, { clientX: 300, clientY: 200, pointerId: 1 });
    };
    stroke();
    expect(missing('Para guardar')).toEqual(['Qué señalas']);
    fireEvent.click(within(form).getByRole('button', { name: 'Deshacer' }));
    expect(missing('Para guardar')).toEqual(['Un trazo en la foto', 'Qué señalas']);
    stroke();
    stroke();
    fireEvent.keyDown(inspector, { key: 'z', metaKey: true });
    fireEvent.change(within(form).getByLabelText('Qué señalas'), {
      target: { value: 'Aquí se desprende el aplanado' },
    });
    fireEvent.click(within(form).getByRole('radio', { name: 'Azul' }));
    expect(save.disabled).toBe(false);

    await act(async () => {
      fireEvent.click(save);
    });
    expect(change).toHaveBeenCalledOnce();
    const data = change.mock.calls[0]![1];
    expect(data.get('change')).toBe('note');
    expect(data.get('issueId')).toBe(markedIssue.id);
    expect(data.get('note')).toBe('Aquí se desprende el aplanado');
    expect(data.get('markPhoto')).toBe(photoId);
    expect(data.get('markInk')).toBe('glacial');
    expect(Number(data.get('markAspect'))).toBeCloseTo(4 / 3, 3);
    expect(JSON.parse(String(data.get('markStrokes')))).toEqual([
      [
        [0.1, 0.1],
        [0.5, 0.5],
      ],
    ]);
    expect(brush.getAttribute('aria-pressed')).toBe('false');
    expect(document.activeElement).toBe(brush);
  });

  it('leaves Esc to the inspector over the detail', () => {
    board([markedIssue]);
    const panel = openIssue('INC-002');
    fireEvent.click(within(panel).getByRole('button', { name: 'Ver grieta.jpg en grande' }));
    expect(screen.getByRole('dialog', { name: 'Fotos de INC-002' })).toBeTruthy();
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(screen.getByRole('dialog', { name: /^INC-002:/ })).toBeTruthy();
  });

  it('puts the brush down on Esc, and holds the photo while it has strokes', () => {
    board([
      sampleIssue(3, {
        events: [
          sampleIssue(3).events[0]!,
          sampleEvent('closed', '2026-12-10T17:00:00.000Z', {
            photos: [samplePhoto('00000000-0000-4000-8000-0000000000c1', 'quedo.jpg')],
          }),
        ],
        status: 'closed',
      }),
    ]);
    fireEvent.click(screen.getByRole('button', { name: 'Ver 2 fotos de INC-003' }));
    const inspector = screen.getByRole('dialog', { name: 'Fotos de INC-003' });
    fireEvent.keyDown(inspector, { key: 'b' });
    const brush = within(inspector).getByRole('button', { name: 'Señalar' });
    expect(brush.getAttribute('aria-pressed')).toBe('true');
    expect(within(inspector).getByRole('button', { name: 'Datos de la foto' })).toHaveProperty(
      'disabled',
      true,
    );
    fireEvent(inspector, new Event('cancel', { cancelable: true }));
    expect(brush.getAttribute('aria-pressed')).toBe('false');
    expect(screen.getByRole('dialog', { name: 'Fotos de INC-003' })).toBeTruthy();
    expect(inspector.textContent).toContain('1 de 2');
  });
});
