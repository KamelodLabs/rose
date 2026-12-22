import { mentions, addressed } from '@/shared/continuity/mentions';
import { zoneDay } from '@/shared/continuity/zones';
import { drawRange } from '@/shared/continuity/calendar';
import { RouteOutlet, PairedSurface } from '@/app/route-outlet';
import { useAccess, EntryScreen } from '@/app/workspace-access';
import { useContext } from 'react';
import { Session } from '@/features/assistant';
import { SharedSession, Scope } from '@/app/shared-session';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import {
  ReminderReply,
  FileAnswer,
  ProjectPicker,
  Workday,
  respond,
  findWork,
} from '@/features/continuity';
import type { SharedProject } from '@/shared/continuity/project';

afterEach(() => window.history.replaceState(null, '', window.location.pathname));
const project: SharedProject = {
  id: 'tower-001',
  name: 'Torre Norte',
  documents: [],
  tasks: [
    { id: 'task-001', title: 'Colado', due: '', blocked: false },
    { id: 'task-002', title: 'Acero', owner: 'Ana', due: '', blocked: false },
  ],
  reports: [
    {
      id: 'report-001',
      taskId: 'task-001',
      title: 'Colado',
      quantity: '45',
      unit: 'm2',
      note: 'Turno tarde',
      date: '2026-12-20T03:47:51.824Z',
      blocked: false,
      files: [{ name: 'a.png', data: 'YQ==', image: true }],
    },
  ],
};
it('keeps closed incidents distinct from measured progress in overview and Dosp', () => {
  const issue = {
    ...project.reports[0]!,
    id: 'closed-001',
    date: '2026-12-21',
    mode: 'Incidencia' as const,
    quantity: '1',
    unit: 'incidencia',
    note: 'Sin acceso',
    files: [],
    issue: {
      blocks: true,
      events: [
        {
          step: 'Cerrar' as const,
          date: '2026-12-22',
          author: 'Ana',
          authorId: 'ana',
          reason: 'Acceso liberado',
        },
      ],
    },
  };
  const site = { ...project, reports: [issue, ...project.reports] };
  render(<Workday project={site} update={vi.fn()} section="resumen" />);
  expect(screen.getByRole('link', { name: 'Incidencia · Cerrada' })).toBeTruthy();
  expect(respond(site, 'Último avance de Colado', '').reportId).toBe('report-001');
});

it('finds records by note, document name or assignee within the current site', () => {
  expect(findWork(project, 'tárde')[0]?.href).toBe('/evidencia#report-001');
  expect(findWork(project, 'a.png')[0]?.href).toBe('/evidencia#report-001');
  expect(findWork(project, 'Acero Ana')[0]?.href).toBe('/programa#task-002');
  expect(findWork({ ...project, reports: [] }, 'tarde')).toEqual([]);
});

it('shows readers the actual review history without exposing writes', () => {
  render(
    <Workday
      project={{
        ...project,
        reports: [
          {
            ...project.reports[0]!,
            reviews: [{ date: '2026-12-23', status: 'Observado', note: 'Adjuntar medición' }],
          },
        ],
      }}
      update={vi.fn()}
      section="control"
      member={{ name: 'Ana', role: 'reader' }}
    />,
  );
  expect(screen.getByText(/Adjuntar medición/)).toBeTruthy();
  expect(screen.queryByText('Aprobar')).toBeNull();
});
it('submits only approved measured quantities and preserves the rate snapshot', () => {
  const update = vi.fn();
  const p: SharedProject = {
    ...project,
    rates: [{ taskId: 'task-001', quantity: 60, unit: 'm²', price: 250 }],
    reports: [
      {
        ...project.reports[0]!,
        reviews: [{ date: '2026-12-23', status: 'Aprobado', note: 'Conforme' }],
      },
    ],
  };
  render(<Workday project={p} update={update} section="costos" />);
  expect(screen.getByLabelText('Cantidad a estimar')).toHaveProperty('value', '45');
  fireEvent.click(screen.getByText('Enviar a revisión'));
  expect(update.mock.calls[0]![0].claims[0]).toMatchObject({
    quantity: 45,
    price: 250,
    status: 'En revisión',
  });
});
it('opens a change request in context and links its inbox entry', () => {
  const update = vi.fn();
  const view = render(<Workday project={project} update={update} section="control" />);
  fireEvent.click(screen.getByText('Nueva solicitud'));
  fireEvent.change(screen.getByLabelText('Tipo de control'), { target: { value: 'Cambio' } });
  fireEvent.change(screen.getByLabelText('Alcance y motivo del cambio'), {
    target: { value: 'Ajustar nivel' },
  });
  fireEvent.click(screen.getByText('Abrir solicitud'));
  const p = update.mock.calls[0]![0];
  view.rerender(<Workday project={p} update={update} section="alertas" />);
  expect(screen.getByText(/Cambio · Ajustar nivel/).closest('a')?.hash).toBe('#' + p.threads[0].id);
});
it('keeps field drafts isolated when switching tasks', () => {
  render(<Workday project={project} update={vi.fn()} section="campo" />);
  const draft = () => screen.getByRole('textbox', { name: 'Nota de campo' });
  const select = (value: string) =>
    fireEvent.change(screen.getByLabelText('Actividad'), { target: { value } });
  fireEvent.change(draft(), { target: { value: 'Borrador local' } });
  fireEvent.change(screen.getByLabelText('Cantidad'), { target: { value: '22' } });
  fireEvent.change(screen.getByLabelText('Ubicación'), { target: { value: 'Eje B' } });
  fireEvent.click(screen.getByText('Incidencia'));
  expect(draft()).toHaveProperty('value', '');
  fireEvent.click(screen.getByText('Avance'));
  select('task-002');
  expect(draft()).toHaveProperty('value', '');
  select('task-001');
  expect(draft()).toHaveProperty('value', 'Borrador local');
  expect(screen.getByLabelText('Cantidad')).toHaveProperty('value', '22');
  expect(screen.getByLabelText('Ubicación')).toHaveProperty('value', 'Eje B');
  expect(screen.getAllByLabelText('Nota de campo')).toHaveLength(1);
});
it('rejects saving an activity changed by another device', () => {
  const update = vi.fn();
  const view = render(<Workday project={project} update={update} section="programa" />);
  fireEvent.click(screen.getByText('Acero'));
  const changed = { ...project, tasks: project.tasks.map((t) => ({ ...t, blocked: true })) };
  view.rerender(<Workday project={changed} update={update} section="programa" />);
  expect(screen.getByText('Guardar actividad').closest('button')).toHaveProperty('disabled', true);
});
it('records a nonblocking incident against the current activity', () => {
  const update = vi.fn();
  render(<Workday project={project} update={update} section="campo" taskId="task-002" />);
  fireEvent.click(screen.getByText('Incidencia'));
  fireEvent.change(screen.getByRole('textbox', { name: 'Nota de campo' }), {
    target: { value: 'Revisar armado' },
  });
  fireEvent.click(screen.getByText('Guardar incidencia'));
  expect(update.mock.calls[0]![0].reports[0]).toMatchObject({
    mode: 'Incidencia',
    unit: 'incidencia',
    taskId: 'task-002',
    blocked: false,
  });
});
it('filters control by review state, not by file type', () => {
  render(<Workday project={project} update={vi.fn()} section="control" />);
  fireEvent.change(screen.getByLabelText('Estado de revisión'), { target: { value: 'Aprobado' } });
  expect(screen.queryByText('Turno tarde')).toBeNull();
});
it('reviews a field record in its source activity with the actual attachment', () => {
  const update = vi.fn();
  render(<Workday project={project} update={update} section="evidencia" />);
  expect(screen.getByText(/Turno tarde/)).toBeTruthy();
  expect(screen.getByAltText('a.png').getAttribute('src')).toBe('data:image/png;base64,YQ==');
  const dialog = screen.getByLabelText('Fotografías de Colado');
  Object.defineProperty(dialog, 'showModal', { value: () => dialog.setAttribute('open', '') });
  expect(screen.queryByAltText('Vista ampliada')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /Ver fotos de Colado/ }));
  for (const image of [screen.getByAltText('a.png'), screen.getByAltText('Vista ampliada')]) {
    expect(image.getAttribute('data-nimg')).toBeNull();
    expect(image.getAttribute('width')).toBeNull();
    expect(image.getAttribute('height')).toBeNull();
    expect(image.getAttribute('src')).toBe('data:image/png;base64,YQ==');
  }
  fireEvent.click(screen.getByText('Revisar reporte'));
  fireEvent.click(screen.getByText('Aprobar'));
  expect(update.mock.calls[0]![0].reports[0].reviews[0].status).toBe('Aprobado');
});
it('updates ownership without touching the other activity', () => {
  const update = vi.fn();
  render(<Workday project={project} update={update} section="programa" />);
  fireEvent.change(screen.getByDisplayValue('Ana'), { target: { value: 'Eva' } });
  fireEvent.blur(screen.getByDisplayValue('Eva'));
  expect(update.mock.calls[0]![0].tasks[1].owner).toBe('Eva');
});
it('moves a weekly reminder to its next date instead of closing it', () => {
  const update = vi.fn();
  const reminder = {
    taskId: 'task-001',
    created: '2026-12-20T03:47:51.824Z',
    date: '2026-12-20',
    body: 'Revisar losa',
    done: false,
    interval: 7,
  };
  render(
    <Workday project={{ ...project, reminders: [reminder] }} update={update} section="alertas" />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Pausar' }));
  expect(update.mock.calls[0]![0].reminders[0]).toEqual({ ...reminder, suspended: true });
  update.mockClear();
  fireEvent.click(screen.getByRole('checkbox'));
  expect(update.mock.calls[0]![0].reminders[0]).toMatchObject({ done: false, date: '2026-12-27' });
});
it('keeps synced history off the live log without losing its source', () => {
  function Live() {
    const session = useContext(Session)!;
    return <div role="log">{session.messages.map((m) => m.text)}</div>;
  }
  const p: SharedProject = {
    ...project,
    turns: [
      {
        created: '2026-12-20T12:00:00Z',
        scope: 'project',
        prompt: 'Última evidencia',
        kind: 'consulta',
        body: 'Turno tarde',
        status: 'done',
        taskId: 'task-001',
        reportId: 'report-001',
        original: '',
      },
    ],
  };
  render(
    <SharedSession project={p} update={vi.fn()}>
      <Scope project={p} />
      <Live />
    </SharedSession>,
  );
  expect(screen.getByRole('log').textContent).toBe('');
  const history = screen.getByText(/Historial/).closest('details')!;
  expect(history.open).toBe(false);
  fireEvent.click(history.querySelector('summary')!);
  fireEvent.click(screen.getByText('Pendientes · 0'));
  expect(screen.getByText('No hay propuestas pendientes.')).toBeTruthy();
  fireEvent.click(within(history).getByText('Todo'));
  fireEvent.change(within(history).getByLabelText('Buscar en el historial'), {
    target: { value: 'ultima' },
  });
  expect(screen.getByAltText('a.png').getAttribute('data-nimg')).toBeNull();
  expect(screen.getByText(/Colado · Pendiente de revisión/)).toBeTruthy();
  expect(screen.getByText(/Ver fuente/).closest('a')?.hash).toBe('#report-001');
});
it('presents measured quantities and dates without raw storage syntax', () => {
  render(<Workday project={project} update={vi.fn()} section="evidencia" />);
  expect(screen.getByText(/45 m²/)).toBeTruthy();
  expect(screen.getByRole('time').getAttribute('datetime')).toBe(project.reports[0]!.date);
});
it('opens the activity editor in the keyboard reading path', () => {
  render(<Workday project={project} update={vi.fn()} section="programa" />);
  fireEvent.click(screen.getByText('Acero'));
  expect(document.activeElement?.closest('form')).toBeTruthy();
});
it('keeps new requests out of the review queue until requested', () => {
  render(<Workday project={project} update={vi.fn()} section="control" />);
  expect(screen.getByLabelText('Tipo de control').closest('details')?.open).toBe(false);
});
it('renders exactly one work surface in the active route segment', () => {
  const Legacy = vi.fn(() => <div>Local</div>);
  const slot = (
    <RouteOutlet>
      <Legacy />
    </RouteOutlet>
  );
  const view = render(
    <PairedSurface.Provider value={<div>Compartida</div>}>{slot}</PairedSurface.Provider>,
  );
  expect(screen.getByText('Compartida')).toBeTruthy();
  expect(Legacy).not.toHaveBeenCalled();
  view.rerender(slot);
  expect(screen.getByText('Local')).toBeTruthy();
  expect(screen.queryByText('Compartida')).toBeNull();
});
it('keeps the linked revision after new imports, including files from a single batch', () => {
  const file = {
    name: 'Eje-B.pdf',
    data: 'QQ==',
    image: false,
    added: '2026-12-21T10:00:00Z',
    version: 1,
  };
  const site = { ...project, documents: [file, { ...file, name: 'Eje-A.pdf' }] };
  const link = findWork(site, 'Eje-B.pdf')[0]!.href;
  const updated = {
    ...site,
    documents: [{ ...file, version: 2, data: 'Qg==' }, ...site.documents],
  };
  const hits = findWork(updated, 'Eje-B.pdf');
  expect(hits[1]!.href).toBe(link);
  expect(hits[0]!.href).not.toBe(link);
  render(<Workday project={updated} update={vi.fn()} section="archivos" />);
  expect(document.getElementById(link.split('#')[1]!)?.textContent).toContain('v1');
});
it('indexes field photos without copying and filters their tracked metadata', () => {
  const update = vi.fn();
  const sample = {
    ...project,
    reports: project.reports.map((r) => ({ ...r, authorName: 'Clara' })),
    tasks: project.tasks.map((t) => ({ ...t, owner: 'Mario' })),
  };
  const v = render(<Workday project={sample} update={update} section="archivos" />);
  expect(screen.getByText('Registró · Clara')).toBeTruthy();
  expect(screen.getByText('Responsable · Mario')).toBeTruthy();
  expect(screen.getByText(/Ver registro/).closest('a')?.hash).toBe('#report-001');
  fireEvent.click(screen.getByText('Organizar'));
  fireEvent.change(screen.getByLabelText('Etiquetas'), { target: { value: 'losa, revisión' } });
  fireEvent.change(screen.getByLabelText('Anotación'), { target: { value: 'Junta oeste' } });
  fireEvent.click(screen.getByText('Guardar ficha'));
  const p = update.mock.calls[0]![0];
  expect(p.documents).toHaveLength(0);
  expect(p.reports[0].files[0].filing[0]).toMatchObject({
    tags: 'losa, revisión',
    note: 'Junta oeste',
  });
  v.rerender(
    <Workday
      project={p}
      update={update}
      section="archivos"
      member={{ name: 'Ana', role: 'reader' }}
    />,
  );
  expect(screen.queryByText('Organizar')).toBeNull();
  fireEvent.click(screen.getByText('Filtros'));
  fireEvent.change(screen.getByLabelText('Tipo de archivo'), { target: { value: 'PDF' } });
  fireEvent.click(screen.getByText('Cerrar filtros'));
  expect(screen.queryByAltText('a.png')).toBeNull();
  fireEvent.click(screen.getByLabelText('Quitar filtro PDF'));
  expect(screen.getByAltText('a.png')).toBeTruthy();
  const search = screen.getByLabelText('Buscar archivos');
  fireEvent.change(search, { target: { value: 'junta' } });
  expect(screen.getByAltText('a.png')).toBeTruthy();
  fireEvent.change(search, { target: { value: 'ausente' } });
  expect(screen.queryByAltText('a.png')).toBeNull();
});
it('compares only revisions belonging to the same folder and task', () => {
  const file = project.reports[0]!.files[0]!;
  const p = {
    ...project,
    reports: [],
    documents: [
      { ...file, version: 2 },
      { ...file, version: 1, data: 'Yg==' },
      { ...file, version: 1, folder: 'Otro' },
    ],
  };
  render(<Workday project={p} update={vi.fn()} section="archivos" />);
  expect(screen.getAllByText('Comparar con v1')).toHaveLength(1);
  fireEvent.click(screen.getByText('Comparar con v1'));
  expect(screen.getByText('Contenido distinto')).toBeTruthy();
});

it('previews keyboard changes, cascades dates, and only publishes on save', () => {
  const update = vi.fn();
  const tasks = [
    { ...project.tasks[0]!, due: '2026-12-10', duration: 2 },
    { ...project.tasks[1]!, due: '2026-12-11', after: ['task-001'] },
  ];
  render(<Workday project={{ ...project, tasks }} update={update} section="programa" />);
  const bar = screen.getByLabelText('Editar fechas de Colado');
  fireEvent.keyDown(bar, { key: 'ArrowRight' });
  expect(screen.getByText(/1 sucesora/)).toBeTruthy();
  expect(update).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Cancelar'));
  expect(update).not.toHaveBeenCalled();
  fireEvent.keyDown(bar, { key: 'ArrowRight', shiftKey: true });
  expect(screen.queryByLabelText('Duración en días')).toBeNull();
  fireEvent.click(screen.getByText('Ajustar detalles'));
  expect((screen.getByLabelText('Duración en días') as HTMLInputElement).value).toBe('3');
  fireEvent.click(screen.getByText('Guardar actividad'));
  expect(update.mock.calls[0]![0].tasks.map((t: { due: string }) => t.due)).toEqual([
    '2026-12-11',
    '2026-12-12',
  ]);
});

it('reviews dependencies, rejects cycles and leaves cancellation unpublished', () => {
  const tasks = [
    { ...project.tasks[0]!, due: '2026-12-10' },
    { ...project.tasks[1]!, due: '2026-12-09' },
  ];
  const update = vi.fn();
  const view = render(
    <Workday section="programa" project={{ ...project, tasks }} update={update} />,
  );
  const click = (name: string) => fireEvent.click(screen.getByText(name));
  const pick = (name: string) => fireEvent.click(screen.getByLabelText('Editar fechas de ' + name));
  click('Vincular actividades');
  pick('Colado');
  pick('Acero');
  expect(screen.getByText(/^→ 11 dic 2026 · Ana/)).toBeTruthy();
  click('Cancelar vínculo');
  expect(update).not.toHaveBeenCalled();
  click('Vincular actividades');
  pick('Colado');
  pick('Acero');
  click('Confirmar vínculo');
  const changed = update.mock.calls[0]![0];
  expect(changed.tasks[1].after).toEqual(['task-001']);
  view.rerender(<Workday section="programa" project={changed} update={update} />);
  click('Vincular actividades');
  pick('Acero');
  pick('Colado');
  expect(screen.getByText(/Dependencia circular/)).toBeTruthy();
  expect(screen.queryByText('Confirmar vínculo')).toBeNull();
  click('Cancelar vínculo');
  click('Vincular actividades');
  pick('Colado');
  pick('Acero');
  click('Quitar vínculo');
  expect(update.mock.calls[1]![0].tasks[1].after).toEqual([]);
});
it('compares the finish date and critical path without publishing an alternate schedule', () => {
  const update = vi.fn();
  const tasks = [
    { ...project.tasks[0]!, due: '2026-12-10' },
    { ...project.tasks[1]!, due: '2026-12-09' },
  ];
  const planning = {
    scenarios: [
      {
        name: 'Alternativa',
        created: '2026-12-01',
        dates: [{ id: 'task-002', due: '2026-12-15' }],
      },
    ],
  };
  render(<Workday section="programa" project={{ ...project, tasks, planning }} update={update} />);
  fireEvent.change(screen.getByLabelText('Comparar escenario'), {
    target: { value: 'Alternativa' },
  });
  expect(screen.getByText(/Entran en ruta crítica: Acero/)).toBeTruthy();
  expect(screen.getByText(/Salen de ruta crítica: Colado/)).toBeTruthy();
  fireEvent.click(screen.getByText('Salir'));
  expect(update).not.toHaveBeenCalled();
});

it('skips existing names and prevents importing a child without its predecessor', async () => {
  const update = vi.fn();
  const rows = [
    { ...project.tasks[0]!, id: 'dup', due: '2026-12-01' },
    { ...project.tasks[0]!, id: 'first', title: 'Trazo', due: '2026-12-02' },
    {
      ...project.tasks[1]!,
      id: 'second',
      title: 'Cimbra',
      due: '2026-12-03',
      after: ['first'],
      plan: { lags: { first: 2 } },
    },
  ];
  render(
    <Workday
      project={project}
      section="programa"
      update={update}
      readPlan={async () => ({ rows, message: 'Programa' })}
    />,
  );
  fireEvent.click(screen.getByText('Importar'));
  fireEvent.change(screen.getByLabelText('Seleccionar archivo'), {
    target: { files: [new File([''], 'obra.xlsx')] },
  });
  const first = await screen.findByLabelText('Importar Trazo');
  expect(screen.getByLabelText('Importar Colado').matches(':disabled')).toBe(true);
  fireEvent.click(first);
  expect(screen.getByText(/Falta una predecesora/)).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Agregar 1 actividad' }).matches(':disabled')).toBe(
    true,
  );
  fireEvent.click(first);
  expect(update).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Agregar 2 actividades'));
  expect(update.mock.calls[0]![0].tasks.at(-1).due).toBe('2026-12-05');
});
it('adds a row without replacing the grid and rejects duplicate names', () => {
  const update = vi.fn();
  render(<Workday project={project} update={update} section="programa" />);
  const field = screen.getByLabelText('Añadir actividad en línea');
  for (const value of [' acero ', 'Cimbra']) {
    fireEvent.change(field, { target: { value } });
    fireEvent.submit(field.closest('form')!);
  }
  expect(update).toHaveBeenCalledTimes(1);
  expect(update.mock.calls[0]![0].tasks.at(-1).title).toBe('Cimbra');
  expect(document.activeElement).toBe(field);
});
it('collapses a front, compares baseline dates and simulates a delay without saving', () => {
  const update = vi.fn();
  const tasks = [
    { ...project.tasks[0]!, plan: { front: 'Nivel 1' }, due: '2026-12-10', baseline: '2026-12-08' },
  ];
  render(<Workday project={{ ...project, tasks }} update={update} section="programa" />);
  const front = screen.getByRole('button', { name: /Nivel 1/ });
  fireEvent.click(front);
  expect(screen.queryByText('Colado')).toBeNull();
  fireEvent.click(front);
  fireEvent.click(screen.getByText('Tabla'));
  expect(screen.getByText('+2 d')).toBeTruthy();
  fireEvent.click(screen.getByText('Colado'));
  fireEvent.click(screen.getByText(/Dosp · Simular/));
  fireEvent.change(screen.getByLabelText('Días naturales'), { target: { value: '3' } });
  expect(screen.getByText(/desplazaría 3 días/)).toBeTruthy();
  expect(update).not.toHaveBeenCalled();
});
it('opens the same activity from the board and its month and hides empty filters', () => {
  const tasks = [{ ...project.tasks[0]!, due: '2026-12-24' }];
  render(<Workday project={{ ...project, tasks }} update={vi.fn()} section="programa" />);
  expect(screen.queryByText('Mis vistas')).toBeNull();
  fireEvent.click(screen.getByText('Tablero'));
  expect(screen.getByText('Programadas · 1')).toBeTruthy();
  fireEvent.click(screen.getByText('Calendario'));
  fireEvent.click(screen.getByText('Colado'));
  expect((screen.getByLabelText('Fin previsto') as HTMLInputElement).value).toBe('2026-12-24');
});
it('hands off dated activities only and respects the selected rows', () => {
  const tasks = [
    ...project.tasks.map((t) => ({ ...t, due: '2026-12-24' })),
    { id: 'extra', title: 'Pendiente', blocked: false, due: '' },
  ];
  render(<Workday project={{ ...project, tasks }} update={vi.fn()} section="programa" />);
  fireEvent.click(screen.getByText('Exportar fechas en CSV'));
  const field = screen.getByLabelText('Actividades y fechas en CSV') as HTMLTextAreaElement;
  expect(field.value).toBe('Tarea,Fecha\nColado,2026-12-24\nAcero,2026-12-24');
  fireEvent.click(screen.getByLabelText('Seleccionar Acero'));
  expect(field.value).toBe('Tarea,Fecha\nAcero,2026-12-24');
});
it('filters the programme to unresolved decisions from Dosp', async () => {
  const tasks = [
    { ...project.tasks[0]!, blocked: true },
    { ...project.tasks[1]!, due: '2099-12-31' },
  ];
  render(<Workday project={{ ...project, tasks }} update={vi.fn()} section="programa" />);
  fireEvent.click(screen.getByText(/1 actividad requiere revisión/));
  fireEvent.click(await screen.findByText(/Revisar en el programa/));
  expect(screen.getByLabelText('Asignar fechas · Colado')).toBeTruthy();
  expect(screen.queryByLabelText('Editar fechas de Acero')).toBeNull();
  fireEvent.click(screen.getByText('Ampliar cronograma'));
  expect(screen.getByText('Mostrar columnas').getAttribute('aria-pressed')).toBe('true');
});

it('counts working days in a drawn range and respects milestones', () => {
  const task = project.tasks[0]!;
  for (const calendar of [5, 6, 7] as const) {
    const row = drawRange({ ...task, plan: { calendar } }, '2026-12-18', '2026-12-21');
    expect(row.duration).toBe(calendar - 3);
    expect(row.due).toBe('2026-12-21');
  }
  expect(
    drawRange({ ...task, milestone: true, plan: { calendar: 5 } }, '2026-12-19', '2026-12-24').due,
  ).toBe('2026-12-21');
});
it('switches between calendar intervals and provides explicit navigation when zoomed', () => {
  const tasks = [
    { ...project.tasks[0]!, due: '2026-12-01' },
    { ...project.tasks[1]!, due: '2027-03-10' },
  ];
  render(<Workday project={{ ...project, tasks }} update={vi.fn()} section="programa" />);
  expect(screen.getByTitle('2027-01-01')).toBeTruthy();
  fireEvent.click(screen.getByText('Semana'));
  expect(screen.getByTitle('2026-12-07')).toBeTruthy();
  expect(screen.getByLabelText('Periodo siguiente')).toBeTruthy();
  fireEvent.click(screen.getByText('Ajustar'));
  expect(screen.queryByLabelText('Periodo siguiente')).toBeNull();
});
it('keeps matching evidence reachable after a large activity list', () => {
  const tasks = Array.from({ length: 65 }, (_, i) => ({ ...project.tasks[0]!, id: String(i) }));
  const hits = findWork({ ...project, tasks }, 'Colado');
  expect(hits).toHaveLength(66);
  expect(hits.at(-1)).toMatchObject({ group: 'Evidencia', href: '/evidencia#report-001' });
});
it('keeps PDF attachments separate while moving between photos in one field record', () => {
  const report = {
    ...project.reports[0]!,
    files: [
      { name: 'a.png', data: 'YQ==', image: true },
      { name: 'plano.pdf', data: 'Yw==', image: false },
      { name: 'b.jpg', data: 'Yg==', image: true },
    ],
  };
  render(
    <Workday project={{ ...project, reports: [report] }} update={vi.fn()} section="evidencia" />,
  );
  const dialog = screen.getByLabelText('Fotografías de Colado');
  Object.defineProperty(dialog, 'showModal', { value: () => dialog.setAttribute('open', '') });
  expect(screen.getByRole('button', { name: 'plano.pdf' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Ver fotos de Colado · 2' }));
  fireEvent.keyDown(dialog, { key: 'ArrowRight' });
  expect(screen.getByText('2 de 2')).toBeTruthy();
  expect(screen.getByAltText('Vista ampliada').getAttribute('src')).toBe(
    'data:image/jpeg;base64,Yg==',
  );
  expect(screen.getByText('Descargar original').getAttribute('download')).toBe('b.jpg');
  fireEvent.click(screen.getByRole('button', { name: 'Foto 1' }));
  expect(screen.getByText('Descargar original').getAttribute('download')).toBe('a.png');
});

it('keeps reminder edits scoped to the activity and prevents overwriting a concurrent edit', () => {
  const update = vi.fn();
  const reminder = {
    body: 'Revisar losa',
    created: '2026-12-20T08:30:00Z',
    date: '2027-02-01',
    taskId: 'task-001',
    time: '08:30',
    interval: 0,
    done: false,
  };
  const site = { ...project, reminders: [reminder] };
  const view = render(<Workday project={site} section="alertas" update={update} />);
  const reply = respond(site, 'Resumen de recordatorios de Colado', '');
  expect(reply.body).toMatch(/Colado.*08:30.*Revisar losa/);
  expect(reply.reportId).toBeUndefined();
  fireEvent.click(screen.getByRole('button', { name: 'Editar' }));
  fireEvent.change(screen.getByLabelText('Hora'), { target: { value: '09:15' } });
  view.rerender(
    <Workday
      project={{ ...site, reminders: [{ ...reminder, time: '10:00' }] }}
      section="alertas"
      update={update}
    />,
  );
  expect(screen.getByRole('alert').textContent).toContain('cambió');
  fireEvent.click(screen.getByRole('button', { name: 'Guardar aviso' }));
  expect(update).not.toHaveBeenCalled();
});
it('creates a scheduled reminder in the chosen activity and limits editing to the personal profile', () => {
  const update = vi.fn();
  const view = render(<Workday project={project} section="alertas" update={update} />);
  fireEvent.click(screen.getByText('Nuevo recordatorio'));
  fireEvent.change(screen.getByLabelText('Recordatorio'), { target: { value: 'Revisar losa' } });
  fireEvent.change(screen.getByLabelText('Actividad'), { target: { value: 'task-002' } });
  fireEvent.change(screen.getByLabelText('Hora'), { target: { value: '09:15' } });
  fireEvent.change(screen.getByLabelText('Zona horaria'), { target: { value: 'America/Tijuana' } });
  fireEvent.click(screen.getByText('Guardar aviso'));
  const next = update.mock.calls[0]![0];
  expect(next.reminders[0]).toMatchObject({
    taskId: 'task-002',
    time: '09:15',
    timeZone: 'America/Tijuana',
    body: 'Revisar losa',
    done: false,
  });
  view.rerender(
    <Workday
      project={next}
      member={{ name: 'Ana', role: 'reader' }}
      section="alertas"
      update={update}
    />,
  );
  expect(screen.queryByText('Editar')).toBeNull();
  expect(screen.queryByText('Nuevo recordatorio')).toBeNull();
  expect(screen.getByRole('checkbox').hasAttribute('disabled')).toBe(true);
});

it('previews manual date changes and their impact before applying dependent dates', () => {
  const update = vi.fn();
  const tasks = [
    { ...project.tasks[0]!, due: '2026-12-22' },
    { ...project.tasks[1]!, due: '2026-12-23', after: ['task-001'] },
  ];
  render(<Workday project={{ ...project, tasks }} section="programa" update={update} />);
  fireEvent.click(screen.getByLabelText('Editar fechas de Colado'));
  fireEvent.change(screen.getByLabelText('Fin previsto'), { target: { value: '2026-12-24' } });
  const impact = screen.getByLabelText('Impacto en el programa');
  expect(impact.textContent).toContain('Se retrasa 2 días');
  expect(impact.textContent).toContain('1 sucesora afectada');
  expect(impact.textContent).toMatch(/Acero.*23.*25/);
  fireEvent.click(screen.getByText('Cancelar'));
  expect(update).not.toHaveBeenCalled();
});

it('keeps favorites on this browser and only accepts an unambiguous obra search', () => {
  const choose = vi.fn();
  const other = { ...project, id: 'tower-002', name: 'Torre Sur', reports: [] };
  const props = { choose, active: project.id, projects: [{ project }, { project: other }] };
  function open() {
    const dialog = document.querySelector('dialog[aria-label="Mis obras"]') as HTMLDialogElement;
    dialog.showModal = () => dialog.setAttribute('open', '');
    dialog.close = () => dialog.removeAttribute('open');
    fireEvent.click(screen.getByRole('button', { name: 'Obra activa · ' + project.name }));
  }
  const view = render(<ProjectPicker {...props} />);
  open();
  fireEvent.click(screen.getByRole('button', { name: 'Favorita · Torre Sur' }));
  view.unmount();
  render(<ProjectPicker {...props} />);
  open();
  expect(
    screen.getByRole('button', { name: 'Favorita · Torre Sur' }).getAttribute('aria-pressed'),
  ).toBe('true');
  const box = screen.getByRole('searchbox');
  fireEvent.change(box, { target: { value: 'Colado' } });
  fireEvent.keyDown(box, { key: 'Enter' });
  expect(choose).not.toHaveBeenCalled();
  fireEvent.change(box, { target: { value: 'Súr torre' } });
  fireEvent.keyDown(box, { key: 'Enter' });
  expect(choose).toHaveBeenCalledWith(other.id);
  localStorage.removeItem('duspine.works.favorites');
  localStorage.removeItem('duspine.works.recent');
});

it('opens the live file catalog by activity and narrows PDF versions without mixing fronts', () => {
  const doc = {
    name: 'Norte.pdf',
    data: 'data:application/pdf;base64,JVBERg==',
    image: false,
    folder: 'Cimentación',
    taskId: 'task-001',
  };
  const site = { ...project, documents: [doc, { ...doc, name: 'Acero.pdf', taskId: 'task-002' }] };
  const turn = respond(site, 'Busca PDF de cimentacion en Colado', 'task-002');
  expect(turn.reportId).toBeUndefined();
  render(<FileAnswer project={site} turn={turn} />);
  expect(screen.getByRole('button', { name: 'Norte.pdf' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Acero.pdf' })).toBeNull();
  fireEvent.change(screen.getByLabelText('Filtrar resultados de Drive'), {
    target: { value: 'ausente' },
  });
  expect(screen.getByText('Coincidencias por nombre o ficha · 0')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Buscar dentro de PDF · 1' })).toBeTruthy();
});

it('reads a CAD header on demand and retains the original for download', () => {
  const file = { name: 'Ruta.DWG', image: false, data: btoa('AC1032test') };
  render(
    <Workday section="archivos" project={{ ...project, documents: [file] }} update={vi.fn()} />,
  );
  const dialog = document.querySelector<HTMLDialogElement>(
    'dialog[aria-label="Vista previa: Ruta.DWG"]',
  )!;
  dialog.showModal = () => dialog.setAttribute('open', '');
  fireEvent.click(screen.getByRole('button', { name: 'Ruta.DWG' }));
  expect(screen.getByText(/Cabecera DWG · AC1032/)).toBeTruthy();
  expect(dialog.querySelector('a[download]')?.getAttribute('href')).toContain(file.data);
});

it('prices the selected row and counts only the latest approved percent', () => {
  const update = vi.fn();
  const reading = (date: string, quantity: string) => ({
    ...project.reports[0]!,
    unit: '%',
    date,
    quantity,
    reviews: [{ date, note: 'OK', status: 'Aprobado' as const }],
  });
  const site = { ...project, reports: [reading('2026-12-19', '30'), reading('2026-12-20', '45')] };
  const view = render(<Workday project={site} update={update} section="costos" />);
  fireEvent.change(screen.getByLabelText('Buscar partida'), { target: { value: 'cola' } });
  fireEvent.click(screen.getByRole('button', { name: /Colado.*45 %/ }));
  expect(screen.getByLabelText('Unidad')).toHaveProperty('value', '%');
  fireEvent.change(screen.getByLabelText('Cantidad'), { target: { value: '100' } });
  fireEvent.change(screen.getByLabelText('Precio unitario'), { target: { value: '50' } });
  fireEvent.click(screen.getByText('Presupuestar'));
  view.rerender(<Workday project={update.mock.calls[0]![0]} update={update} section="costos" />);
  expect(respond(update.mock.calls[0]![0], '¿Cuánto puedo estimar de Colado?', '').body).toContain(
    'Por estimar $2,250.00',
  );
  expect(screen.getByLabelText('Cantidad a estimar')).toHaveProperty('value', '45');
});

it('keeps separate review drafts while filtering the control queue', () => {
  const steel = {
    ...project.reports[0]!,
    id: 'report-002',
    title: 'Acero',
    taskId: 'task-002',
    note: 'Armado',
    date: '2026-12-19',
  };
  render(
    <Workday
      project={{ ...project, reports: [project.reports[0]!, steel] }}
      update={vi.fn()}
      section="control"
    />,
  );
  const search = screen.getByLabelText('Buscar reportes');
  fireEvent.change(screen.getByLabelText('Revisión de Colado'), {
    target: { value: 'Confirmar medición' },
  });
  fireEvent.change(search, { target: { value: 'Acero' } });
  expect(screen.getByLabelText('Revisión de Acero')).toHaveProperty('value', '');
  fireEvent.change(search, { target: { value: '' } });
  expect(screen.getByLabelText('Revisión de Colado')).toHaveProperty('value', 'Confirmar medición');
});

it('finds BCF comments within Dosp scope and cites the topic', async () => {
  const data = btoa(
    '<Markup><Topic Guid="a"><Title>Viga</Title></Topic><Comment Guid="b"><Comment>Revisar apoyos</Comment></Comment></Markup>',
  );
  const doc = { name: 'temas.bcf', data, image: false, taskId: 'task-001' };
  const site = { ...project, documents: [doc, { ...doc, name: 'oculto.bcf', taskId: 'task-002' }] };
  const turn = respond(site, 'Busca apoyos dentro de documentos de Colado', 'task-002');
  render(<FileAnswer project={site} turn={turn} />);
  expect(screen.getByText(/Ocultar citas del contenido/)).toBeTruthy();
  expect(await screen.findByText('a · Revisar apoyos')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'temas.bcf' })).toBeTruthy();
  expect(screen.queryByText('oculto.bcf')).toBeNull();
});

it('stages a matching BC3 price in pesos with a source and leaves publication explicit', () => {
  const update = vi.fn();
  const data = btoa(
    '~V|Obra|FIEBDC-3/2020|Obra|Torre|ANSI|~K|2\\2\\2\\2\\2\\2\\2\\2\\MXN\\|~C|A01|kg|Acero|25.50|||~C|C02|m²|Cimbra|292.30|||',
  );
  const p = { ...project, documents: [{ name: 'Torre.bc3', data, image: false }] };
  render(<Workday project={p} update={update} section="costos" />);
  fireEvent.click(screen.getByRole('button', { name: /Colado/ }));
  fireEvent.click(screen.getByText('Usar precio de Drive'));
  expect(screen.getByText(/Unidad distinta/)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: /Usar .*292/ }));
  expect(update).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText('Cantidad'), { target: { value: '10' } });
  fireEvent.click(screen.getByText('Presupuestar'));
  const rate = update.mock.calls[0]![0].rates[0];
  expect(rate.price).toBe(292.3);
  expect(rate.entries[0].reason).toContain('Torre.bc3 · v1 · C02');
});

it('keeps photo annotations read only for readers', () => {
  render(
    <Workday
      project={project}
      section="evidencia"
      member={{ name: 'Luis', role: 'reader' }}
      update={vi.fn()}
    />,
  );
  const dialog = screen.getByLabelText('Fotografías de Colado');
  Object.defineProperty(dialog, 'showModal', { value: () => dialog.setAttribute('open', '') });
  fireEvent.click(screen.getByRole('button', { name: /Ver fotos de Colado/ }));
  expect(screen.queryByText('Marcar')).toBeNull();
  expect(screen.getByText('Descargar original')).toBeTruthy();
});

it('keeps the last unpriced activity reachable in a bounded ledger', () => {
  const tasks = Array.from({ length: 5000 }, (_, i) => ({
    ...project.tasks[0]!,
    id: 'task-' + i,
    title: 'Partida ' + i,
  }));
  render(<Workday project={{ ...project, tasks }} update={vi.fn()} section="costos" />);
  expect(screen.getAllByText('Sin precio')).toHaveLength(40);
  fireEvent.click(screen.getByText('Final'));
  fireEvent.click(screen.getByRole('button', { name: /Partida 4999/ }));
  expect(screen.getByLabelText('Precio unitario')).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Buscar partida'), { target: { value: 'Partida 4999' } });
  expect(screen.getAllByText('Sin precio')).toHaveLength(1);
  expect(screen.getByLabelText('Precio unitario')).toBeTruthy();
});
it('rebuilds the search index on an immutable project update', () => {
  expect(findWork(project, 'acero ANA')).toHaveLength(1);
  const next = { ...project, tasks: project.tasks.map((t) => ({ ...t, owner: 'José' })) };
  expect(findWork(next, 'acero ana')).toHaveLength(0);
  expect(findWork(next, 'JOSE acero')).toHaveLength(1);
});

it('restores the query for the same history entry and isolates other projects', () => {
  const props = { section: 'programa', project, update: vi.fn() };
  const first = render(<Workday {...props} />);
  fireEvent.change(screen.getByLabelText('Buscar actividades'), { target: { value: 'Acero' } });
  first.unmount();
  const restored = render(<Workday {...props} />);
  expect(screen.getByLabelText('Buscar actividades')).toHaveProperty('value', 'Acero');
  restored.unmount();
  render(<Workday {...props} project={{ ...project, id: 'obra-otra' }} />);
  expect(screen.getByLabelText('Buscar actividades')).toHaveProperty('value', '');
});

it('lets the reviewer include marks with attribution and return to untouched originals', () => {
  const marks = [
    { author: 'Clara', date: '2026-12-21', points: [[5000, 5000]] as [number, number][] },
  ];
  const report = {
    ...project.reports[0]!,
    files: [{ image: true, name: 'pila.jpg', data: 'Yg==', marks }],
  };
  const original = HTMLDialogElement.prototype.showModal;
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '');
  };
  const update = vi.fn();
  try {
    render(
      <Workday project={{ ...project, reports: [report] }} update={update} section="evidencia" />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Fotos' }));
    fireEvent.click(screen.getByLabelText('Seleccionar pila.jpg'));
    fireEvent.click(screen.getByText('Preparar informe'));
    const proof = document.querySelector<HTMLDialogElement>('.photo-proof')!;
    const img = proof.querySelector('img')!;
    Object.defineProperties(img, { naturalWidth: { value: 600 }, naturalHeight: { value: 800 } });
    fireEvent.load(img);
    const toggle = within(proof).getByLabelText(/Incluir marcas/);
    expect(proof.querySelector('svg')).toBeNull();
    fireEvent.click(toggle);
    expect(proof.querySelector('circle')?.getAttribute('cx')).toBe('3750');
    expect(within(proof).getByText('Marcas de Clara')).toBeTruthy();
    fireEvent.click(toggle);
    expect(proof.querySelector('svg')).toBeNull();
    expect(update).not.toHaveBeenCalled();
  } finally {
    HTMLDialogElement.prototype.showModal = original;
  }
});

it('keeps a cross-report photo selection through filters but isolates workspaces', () => {
  const r = project.reports[0]!;
  const site = {
    ...project,
    reports: [
      r,
      {
        ...r,
        id: 'second',
        title: 'Pilas',
        files: [{ image: true, name: 'pila.jpg', data: 'Yg==' }],
      },
    ],
  };
  const { rerender } = render(<Workday project={site} update={vi.fn()} section="evidencia" />);
  fireEvent.click(screen.getByLabelText('Seleccionar a.png'));
  fireEvent.change(screen.getByLabelText('Buscar reportes'), { target: { value: 'Pilas' } });
  fireEvent.click(screen.getByLabelText('Seleccionar pila.jpg'));
  expect(screen.getByText('2 en selección')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Reportes' }));
  fireEvent.click(screen.getByRole('button', { name: 'Fotos' }));
  expect(screen.getByText('2 en selección')).toBeTruthy();
  rerender(<Workday project={{ ...site, id: 'other' }} update={vi.fn()} section="evidencia" />);
  expect(screen.queryByText('2 en selección')).toBeNull();
});

it('stages multiple Drive files, detects duplicates and versions within the batch', async () => {
  const update = vi.fn();
  render(<Workday project={project} section="archivos" update={update} />);
  fireEvent.change(screen.getByLabelText('Subir archivo'), {
    target: {
      files: [
        new File(['a'], 'a.pdf'),
        new File(['a'], 'a.pdf'),
        new File(['b'], 'a.pdf'),
        new File(['x'], 'x.exe'),
      ],
    },
  });
  expect(await screen.findByText('Igual a la última versión')).toBeTruthy();
  expect(screen.getByText('Nueva versión · v2')).toBeTruthy();
  expect(screen.getByText('Formato no compatible')).toBeTruthy();
  fireEvent.click(screen.getByText('Revisar 2 archivos omitidos'));
  expect(screen.queryByText('Nueva versión · v2')).toBeNull();
  fireEvent.click(screen.getByText('Mostrar todos'));
  expect(update).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText('Carpeta de destino'), { target: { value: 'Norte' } });
  fireEvent.click(screen.getByText('Guardar 2 archivos'));
  expect(update).toHaveBeenCalledTimes(1);
  expect(update.mock.calls[0]![0].documents.slice(0, 2)).toMatchObject([
    { name: 'a.pdf', version: 2, folder: 'Norte' },
    { name: 'a.pdf', version: 1, folder: 'Norte' },
  ]);
});

it('includes the current shift in only the submitted record', () => {
  const update = vi.fn();
  render(<Workday project={project} update={update} section="campo" />);
  const form = screen.getByRole('textbox', { name: 'Nota de campo' }).closest('form')!;
  fireEvent.change(form.querySelector('[name=day-location]')!, { target: { value: ' Eje 2 ' } });
  fireEvent.change(form.querySelector('[name=note]')!, { target: { value: 'Acero' } });
  fireEvent.change(form.querySelector('[name=quantity]')!, { target: { value: '5' } });
  fireEvent.submit(form);
  expect(update.mock.calls[0]![0].reports[0].shiftLog).toEqual({ location: 'Eje 2' });
  expect(form.querySelector('[name=day-location]')).toHaveProperty('value', '');
});

it('cites only the scoped daily log with saved shift data', () => {
  const site = {
    ...project,
    reports: [{ ...project.reports[0]!, shiftLog: { people: '8', location: 'Apoyo A' } }],
  };
  expect(respond(site, 'Último parte de jornada', 'task-001')).toMatchObject({
    reportId: 'report-001',
    body: expect.stringContaining('Apoyo A'),
  });
  expect(respond(site, 'Último parte de jornada', 'task-002').body).not.toContain('Apoyo A');
});

it('opens the selected pending date proposal from alerts without publishing it', () => {
  const t = {
    created: '2026-12-20T12:00:00Z',
    scope: 'task',
    prompt: 'Mover colado',
    kind: 'fecha',
    status: 'paused',
    body: '2026-12-24',
    original: '2026-12-21',
    taskId: 'task-001',
  } as const;
  const p = { ...project, turns: [t] };
  const update = vi.fn();
  const view = render(<Workday project={p} update={update} section="alertas" />);
  const link = screen.getByText(t.prompt).closest('a')!;
  expect(new URL(link.href).searchParams.get('propuesta')).toBe(t.created);
  function Live() {
    const session = useContext(Session)!;
    return <>{session.messages.map((m) => m.result)}</>;
  }
  view.rerender(
    <SharedSession project={p} update={update} taskId={t.taskId} proposal={t.created}>
      <Live />
    </SharedSession>,
  );
  expect(screen.getByText('Retomar')).toBeTruthy();
  expect(update).not.toHaveBeenCalled();
});

it('finds a pending report beyond the first page by note', () => {
  const reports = Array.from({ length: 52 }, (_, i) => ({
    ...project.reports[0]!,
    id: 'item-' + i,
    note: 'Revisión de acero ' + i,
    reviews: [],
  }));
  render(<Workday project={{ ...project, reports }} update={vi.fn()} section="alertas" />);
  fireEvent.change(screen.getByLabelText('Buscar entre pendientes'), {
    target: { value: 'revision de acero 51' },
  });
  expect(screen.getByText(/Revisión de acero 51/).closest('a')?.hash).toBe('#item-51');
});

it('archives a project from its own details and filters the shared portfolio', () => {
  const manage = vi.fn();
  const props = { projects: [{ project }], active: project.id, choose: vi.fn(), manage };
  const view = render(<ProjectPicker {...props} />);
  const dialog = document.querySelector('dialog[aria-label="Mis obras"]') as HTMLDialogElement;
  dialog.showModal = () => dialog.setAttribute('open', '');
  fireEvent.click(screen.getByLabelText('Obra activa · ' + project.name));
  fireEvent.click(screen.getByText('Editar obra actual'));
  fireEvent.change(screen.getByLabelText('Organización'), {
    target: { value: 'Constructora Azul' },
  });
  fireEvent.click(screen.getByLabelText('Archivar obra'));
  fireEvent.click(screen.getByText('Guardar ficha'));
  const saved = manage.mock.calls[0]![0];
  expect(saved.site.archived).toBe(true);
  view.rerender(<ProjectPicker {...props} projects={[{ project: saved }]} />);
  fireEvent.change(screen.getByLabelText('Buscar obra'), { target: { value: 'azul' } });
  expect(screen.getByLabelText('Favorita · ' + project.name)).toBeTruthy();
  fireEvent.click(screen.getByText('Activas'));
  expect(screen.queryByLabelText('Favorita · ' + project.name)).toBeNull();
});

it('opens only the chosen local invitation and stops when the identity changes', () => {
  const original = { ...project, members: [{ id: 'ana-a', name: 'Ana', role: 'field' as const }] };
  function Test({ id }: { id: string }) {
    const rows = [{ project: { ...original, members: [{ ...original.members[0]!, id }] } }];
    const access = useAccess(rows);
    return access.closed ? (
      <EntryScreen projects={rows} access={access} />
    ) : (
      <button onClick={access.signOut}>{access.member?.name ?? 'Personal'}</button>
    );
  }
  try {
    const view = render(<Test id="ana-a" />);
    fireEvent.click(screen.getByText('Personal'));
    fireEvent.click(screen.getByText('Entrar por invitación'));
    fireEvent.click(screen.getByText('Ana · ' + project.name));
    expect(screen.getByText('Ana')).toBeTruthy();
    view.rerender(<Test id="ana-b" />);
    expect(screen.getByText(/invitación anterior/)).toBeTruthy();
    fireEvent.click(screen.getByText('Recuperar acceso'));
    fireEvent.click(screen.getByText('Recuperar perfil personal'));
    expect(screen.getByText('Personal')).toBeTruthy();
  } finally {
    localStorage.removeItem('duspine.local.session');
  }
});

it('requires a separate save to change access and keeps the prior permission', () => {
  const update = vi.fn();
  const p = { ...project, members: [{ id: 'ana-field', name: 'Ana', role: 'field' as const }] };
  render(<Workday project={p} update={update} section="equipo" />);
  fireEvent.click(screen.getByText('Permisos de Ana'));
  fireEvent.change(screen.getByLabelText('Permiso en esta obra'), { target: { value: 'reader' } });
  expect(update).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Guardar permisos'));
  expect(update.mock.calls[0]![0].members[0]).toMatchObject({
    role: 'reader',
    changes: [{ device: 'web', from: { role: 'field' }, to: { role: 'reader' } }],
  });
});

it('groups a reminder by the selected civil day across midnight and daylight saving', () => {
  const instant = new Date('2026-07-05T06:30:00Z');
  expect(zoneDay('America/Tijuana', '', instant)).toBe('2026-07-04');
  expect(zoneDay('America/Mexico_City', '', instant)).toBe('2026-07-05');
  expect(zoneDay(undefined, '2026-07-05', instant)).toBe('2026-07-05');
});

it('reviews the reminder prepared by Dosp before publishing and retains its identity', () => {
  const turn = respond(
    project,
    'Recuérdame revisar losa cada viernes a las 9 am en Tijuana',
    'task-002',
  );
  expect(turn).toMatchObject({
    kind: 'aviso',
    taskId: 'task-002',
    status: 'review',
    alarm: { interval: 7, time: '09:00', timeZone: 'America/Tijuana' },
  });
  expect(turn.body).toBe('Revisar losa en Tijuana');
  const update = vi.fn();
  render(<ReminderReply turn={turn} project={{ ...project, turns: [turn] }} update={update} />);
  expect(update).not.toHaveBeenCalled();
  fireEvent.change(screen.getByPlaceholderText('Revisar losa'), {
    target: { value: 'Validar cimbra' },
  });
  fireEvent.click(screen.getByText('Guardar aviso'));
  const saved = update.mock.calls[0]![0];
  expect(saved.reminders).toEqual([
    expect.objectContaining({
      created: turn.created,
      body: 'Validar cimbra',
      timeZone: 'America/Tijuana',
    }),
  ]);
  expect(saved.turns[0].status).toBe('confirmed');
});

it('routes only whole mentions and clears attention after a reply in the same thread', () => {
  const members = ['Ana', 'Ana Ruiz', 'Anabel'].map((name) => ({ name, role: 'field' as const }));
  expect(mentions('Hola @ana Ruiz, @Ana Ruiz! correo@Ana y @Anabella', members)).toEqual([
    members[1],
  ]);
  expect(mentions('@Ana Ruiz', [members[0]!, { ...members[1]!, suspended: true }])).toEqual([]);
  const event = {
    author: 'Oficina',
    note: '@Ana, revisar',
    date: '2026-12-21',
    action: 'Abrir' as const,
  };
  const thread = {
    id: 'thread-1',
    taskId: 'task-1',
    owner: 'Luis',
    kind: 'Consulta' as const,
    events: [event],
  };
  expect(addressed(thread, members, 'Ana')).toBe(event);
  expect(
    addressed(
      {
        ...thread,
        events: [event, { ...event, author: 'Ana', note: 'Listo', action: 'Comentar' }],
      },
      members,
      'Ana',
    ),
  ).toBeUndefined();
});

it('keeps personal history and deep-linked proposals out of invited sessions', () => {
  const turn = respond(project, 'Recuérdame revisar el contrato mañana', 'task-001');
  const site = { ...project, turns: [turn] };
  function LiveGuest() {
    const session = useContext(Session)!;
    return <div role="log">{session.messages.map((m) => m.text)}</div>;
  }
  render(
    <SharedSession project={site} restricted member="Ana" proposal={turn.created} update={vi.fn()}>
      <Scope project={site} />
      <LiveGuest />
    </SharedSession>,
  );
  expect(screen.getByRole('log').textContent).toBe('');
  expect(screen.queryByText(/Historial/)).toBeNull();
});

it('removes the answered mention without closing the underlying request', () => {
  const member = { name: 'Ana', role: 'field' as const };
  const thread = {
    id: 'thread-mention',
    kind: 'Consulta' as const,
    taskId: 'task-001',
    owner: 'Ana',
    events: [
      { action: 'Abrir' as const, note: '@Ana confirma', author: 'Oficina', date: '2026-12-21' },
      { action: 'Comentar' as const, note: 'Confirmado', author: 'Ana', date: '2026-12-22' },
    ],
  };
  render(
    <Workday
      project={{ ...project, reports: [], members: [member], threads: [thread] }}
      member={member}
      section="alertas"
      update={vi.fn()}
    />,
  );
  expect(screen.getByText('Confirmado')).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Tipo de pendiente'), { target: { value: 'mentions' } });
  expect(screen.getByText('No tienes menciones pendientes.')).toBeTruthy();
  expect(screen.queryByText(/@Ana confirma/)).toBeNull();
});

it('reviews private notes locally without publishing prompts or mixing activities', () => {
  const update = vi.fn();
  function Live() {
    const session = useContext(Session)!;
    return (
      <button onClick={() => session.send('Recuerda que el acceso es por el sur')}>Recordar</button>
    );
  }
  render(
    <SharedSession project={project} update={update} taskId="task-001">
      <Scope project={project} />
      <Live />
    </SharedSession>,
  );
  fireEvent.click(screen.getByText('Recordar'));
  expect(screen.getByDisplayValue('el acceso es por el sur')).toBeTruthy();
  fireEvent.click(screen.getByText('Guardar notas'));
  fireEvent.click(screen.getByText('Mi memoria'));
  expect(screen.getByDisplayValue('el acceso es por el sur')).toBeTruthy();
  fireEvent.click(screen.getByText('Cancelar'));
  fireEvent.change(screen.getByLabelText(/Consultar/), { target: { value: '' } });
  fireEvent.click(screen.getByText('Mi memoria'));
  expect(screen.queryByDisplayValue('el acceso es por el sur')).toBeNull();
  expect(update).not.toHaveBeenCalled();
});

it('opens the activity from a Dosp risk and includes missing assignments', () => {
  const tasks = project.tasks.map((t) => ({ ...t, due: '2099-12-21' }));
  render(
    <Workday
      project={{ ...project, tasks }}
      update={vi.fn()}
      taskId="task-001"
      section="programa"
    />,
  );
  expect(screen.getByText(/1 actividad requiere revisión/)).toBeTruthy();
  expect((screen.getByLabelText('Fin previsto') as HTMLInputElement).value).toBe('2099-12-21');
});

it('projects a duration across a weekend before committing successor dates from the cell', () => {
  const tasks = [
    { ...project.tasks[0]!, due: '2026-12-18', duration: 1, plan: { calendar: 5 as const } },
    {
      ...project.tasks[1]!,
      due: '2026-12-21',
      after: ['task-001'],
      plan: { calendar: 5 as const },
    },
  ];
  const update = vi.fn();
  render(<Workday project={{ ...project, tasks }} update={update} section="programa" />);
  const days = screen.getByLabelText('Duración de Colado');
  fireEvent.change(days, { target: { value: '2' } });
  expect(screen.getByText(/1 sucesora afectada/)).toBeTruthy();
  expect(update).not.toHaveBeenCalled();
  fireEvent.keyDown(days, { key: 'Escape' });
  expect(screen.queryByText('Aplicar duración')).toBeNull();
  fireEvent.change(days, { target: { value: '2' } });
  fireEvent.keyDown(days, { key: 'Enter' });
  expect(update.mock.calls[0]![0].tasks.map((a: { due: string }) => a.due)).toEqual([
    '2026-12-21',
    '2026-12-22',
  ]);
});

it('keeps version comparison read-only until the schedule is reviewed and applied', () => {
  const update = vi.fn();
  const tasks = [{ ...project.tasks[0]!, duration: 2, due: '2026-12-22' }];
  const dates = [{ id: tasks[0]!.id, from: '2026-12-19', due: '2026-12-22', duration: 4 }];
  const planning = { scenarios: [{ name: 'Cierre', dates, created: '2026-12-21' }] };
  render(<Workday section="programa" project={{ ...project, tasks, planning }} update={update} />);
  fireEvent.change(screen.getByLabelText('Comparar escenario'), { target: { value: 'Cierre' } });
  expect(screen.getByText('Mismo fin')).toBeTruthy();
  fireEvent.click(screen.getByText('Revisar antes de aplicar'));
  expect(update).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Aplicar versión al programa'));
  expect(update.mock.calls[0]![0].tasks[0].duration).toBe(4);
});

it('blocks restoring a calendar range that would silently move its start', () => {
  const update = vi.fn();
  const tasks = [
    { ...project.tasks[0]!, duration: 1, due: '2026-12-22', plan: { calendar: 5 as const } },
  ];
  const dates = [{ id: tasks[0]!.id, from: '2026-12-20', due: '2026-12-21', duration: 2 }];
  const planning = { scenarios: [{ name: 'Domingo', dates, created: '2026-12-21' }] };
  render(<Workday section="programa" project={{ ...project, tasks, planning }} update={update} />);
  fireEvent.change(screen.getByLabelText('Comparar escenario'), { target: { value: 'Domingo' } });
  expect(screen.getByText(/impiden restaurar/)).toBeTruthy();
  expect(screen.queryByText('Revisar antes de aplicar')).toBeNull();
  expect(update).not.toHaveBeenCalled();
});

it('shows overcommitment and refuses stale approvals after budget revisions', () => {
  const update = vi.fn();
  const rate = { taskId: project.tasks[0]!.id, price: 10, quantity: 10, unit: 'm²' };
  const renderCosts = (quantity: number) => (
    <Workday
      project={{ ...project, rates: [{ ...rate, quantity }] }}
      section="costos"
      update={update}
    />
  );
  const view = render(renderCosts(10));
  fireEvent.click(screen.getByText('Soportes y movimientos'));
  fireEvent.change(screen.getByLabelText('Importe comprometido'), { target: { value: '120' } });
  fireEvent.change(screen.getByLabelText('Orden o contrato'), { target: { value: 'ABC' } });
  fireEvent.click(screen.getByText('Revisar movimiento'));
  expect(screen.getByText(/Exceso sobre presupuesto/).textContent).toContain('20.00');
  expect(update).not.toHaveBeenCalled();
  view.rerender(renderCosts(11));
  fireEvent.click(screen.getByText('Confirmar movimiento'));
  expect(update).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Volver a editar'));
  fireEvent.click(screen.getByText('Revisar movimiento'));
  fireEvent.click(screen.getByText('Confirmar movimiento'));
  expect(update.mock.calls[0]![0].rates[0].entries[0].amount).toBe(120);
});

it('finds the final scope by owner and front without mounting thousands of options', () => {
  const site = {
    ...project,
    id: 'large-scope',
    tasks: Array.from({ length: 5000 }, (_, i) => ({
      id: 'job-' + i,
      blocked: false,
      title: 'Colado ' + i,
      due: '',
      owner: i === 4999 ? 'María' : 'José',
      plan: { front: 'Eje B' },
    })),
  };
  render(
    <SharedSession project={site} update={vi.fn()}>
      <Scope project={site} />
    </SharedSession>,
  );
  expect(screen.queryAllByRole('option')).toHaveLength(0);
  fireEvent.click(screen.getByRole('button', { name: 'Consultar · Toda la obra' }));
  const input = screen.getByLabelText('Buscar actividad, frente o responsable');
  fireEvent.change(input, { target: { value: 'maria eje' } });
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(screen.getByRole('button', { name: 'Consultar · Colado 4999' })).toBeTruthy();
});

it('remembers the alert horizon without muting overdue reminders or changing the shared site', () => {
  const update = vi.fn();
  const site = {
    ...project,
    id: 'alerts-window',
    reminders: ['2020-01-01', '2099-01-01'].map((date, i) => ({
      date,
      taskId: project.tasks[0]!.id,
      created: date,
      body: 'Horizonte ' + i,
      done: false,
      interval: 0,
      time: '',
    })),
  };
  const view = () => <Workday section="alertas" project={site} update={update} />;
  const rendered = render(view());
  fireEvent.click(
    within(screen.getByRole('group', { name: 'Periodo de agenda' })).getByText('Hoy'),
  );
  rendered.unmount();
  render(view());
  expect(screen.getByText('Horizonte 0')).toBeTruthy();
  expect(screen.queryByText('Horizonte 1')).toBeNull();
  fireEvent.click(screen.getByText(/Ver avisos posteriores/));
  expect(screen.getByText('Horizonte 1')).toBeTruthy();
  expect(update).not.toHaveBeenCalled();
});

it('separates schedule simulation from a request to list late activities', () => {
  const reply = respond(project, 'Actividades con retraso de la obra', '');
  expect(reply.body).toContain('Sin comparación');
  expect(respond(project, 'Si se retrasa Acero dos días', '').taskId).toBe('task-002');
});
