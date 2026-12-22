import { AppState, AccessibilityInfo, Animated, Dimensions } from 'react-native';
import { propose, nextDate, today, transition } from '@/shared/workspace/agent';
import { useFocusEffect } from 'expo-router';
import { Dictate, type Session, type Listener } from '@/shared/ui/dictate';
import { recordLocal } from '@/shared/ui/local-dictation';
import { Orb, TabOrb } from '@/shared/ui/orb';
import { AssistantScreen } from '@/features/assistant';
import { ScheduleScreen } from '@/features/schedule';
import { DriveScreen } from '@/features/drive';
/* eslint-disable @typescript-eslint/no-require-imports */
import type { ReactNode } from 'react';
import { act, render, screen, fireEvent, within } from '@testing-library/react-native';
import { WorkspaceProvider } from '@/shared/workspace/provider';
import { FieldScreen } from '@/features/field';
import { HomeScreen } from '@/features/home';
import {
  assertWorkspace,
  addTask,
  update,
  recentReports,
  createProject,
  initial,
  changeTask,
  finish,
} from '@/shared/workspace/model';
import { includeTeam, selectProfile } from '@/shared/workspace/coordination';
import { load, pickSchedule } from '@/shared/workspace/storage';

jest.mock('@/shared/ui/local-dictation', () => ({
  recordLocal: jest.fn(async (listener: { result: (s: string) => void }) => ({
    stop: () => listener.result('losa terminada'),
    cancel: jest.fn(),
  })),
}));
jest.mock('expo-camera', () => {
  const React = require('react');
  return {
    useCameraPermissions: () => [{ granted: true }, jest.fn()],
    CameraView: ({ ref, onCameraReady }: { ref: unknown; onCameraReady: () => void }) => {
      React.useImperativeHandle(ref, () => ({
        takePictureAsync: async () => ({ uri: 'file:///cam.jpg' }),
      }));
      React.useEffect(onCameraReady, [onCameraReady]);
      return null;
    },
  };
});
jest.mock('expo-router', () => ({
  useFocusEffect: jest.fn(),
  useRouter: () => ({ push: jest.fn() }),
  Link: ({ children }: { children: ReactNode }) => children,
}));

jest.mock('expo-image', () => {
  const { View } = require('react-native');
  return { Image: View };
});

jest.mock('react-native-safe-area-context', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    SafeAreaView: ({ children }: { children: ReactNode }) =>
      React.createElement(View, null, children),
  };
});

jest.mock('@/shared/workspace/storage', () => ({
  pickSchedule: jest.fn(),
  loadStartup: async () => jest.requireMock('@/shared/workspace/storage').load(),
  load: jest.fn(() => ({ state: { version: 1, active: 0, projects: [] }, recovered: false })),
  originalBytes: async (uri: string) =>
    new Uint8Array(
      Array.from('Eje,Cantidad\nB,' + (uri === 'local-2' ? '148' : '147'), (s) => s.charCodeAt(0)),
    ),
  save: jest.fn(),
  pick: async (uri?: string) =>
    uri
      ? { name: 'cam.jpg', uri, image: true }
      : { name: 'losa.pdf', uri: 'file:///losa.pdf', image: false },
}));

it('recovers the edited dictation when a retry stalls and ignores late results', async () => {
  jest.useFakeTimers();
  try {
    const insert = jest.fn();
    await render(<Dictate value="Losa" limit={100} onChange={insert} />);
    const press = (name: string) => fireEvent.press(screen.getByText(name));
    await press('Dictar nota');
    await press('Iniciar dictado');
    await press('Detener dictado');
    await fireEvent.changeText(screen.getByLabelText('Revisar dictado'), 'lista');
    let late!: Listener;
    let complete!: (session: Session) => void;
    jest.mocked(recordLocal).mockImplementationOnce((listener) => {
      late = listener;
      return new Promise((resolve) => {
        complete = resolve;
      });
    });
    await press('Volver a dictar');
    await act(async () => {
      jest.advanceTimersByTime(30000);
    });
    expect(screen.getByText(/no inició a tiempo/)).toBeTruthy();
    const cancel = jest.fn();
    await act(async () => {
      late.result('otro texto');
      complete({ stop: jest.fn(), cancel });
    });
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText('Revisar dictado').props.value).toBe('lista');
    expect(insert).not.toHaveBeenCalled();
    await press('Insertar texto');
    expect(insert).toHaveBeenCalledWith('Losa lista');
  } finally {
    jest.useRealTimers();
  }
});

it('permits the Android permission dialog and cancels an actual background recording', async () => {
  const prior = AppState.currentState;
  const cancel = jest.fn();
  let background!: () => void;
  const listen = AppState.addEventListener;
  AppState.addEventListener = (event, fn) => {
    if (event !== 'change') return listen(event, fn);
    const notify = fn as (state: 'background') => void;
    background = () => notify('background');
    return { remove: jest.fn() };
  };
  try {
    AppState.currentState = 'active';
    jest.mocked(recordLocal).mockImplementationOnce(async (listener) => {
      const allowed = await listener.authorize(async () => {
        AppState.currentState = 'background';
        background();
        AppState.currentState = 'active';
        return { granted: true };
      });
      if (!allowed) throw Error('No permission');
      return { cancel, stop: jest.fn() };
    });
    await render(<Dictate value="" limit={100} onChange={jest.fn()} />);
    await fireEvent.press(screen.getByText('Dictar nota'));
    await fireEvent.press(screen.getByText('Iniciar dictado'));
    expect(screen.getByText('Detener dictado')).toBeTruthy();
    expect(cancel).not.toHaveBeenCalled();
    await act(async () => background());
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Dictado interrumpido.')).toBeTruthy();
  } finally {
    AppState.addEventListener = listen;
    AppState.currentState = prior;
  }
});

it('loads once while fonts are pending and reveals the validated project when ready', async () => {
  const site = createProject(initial, 'Torre', 'Losa');
  expect(() => assertWorkspace({ ...site, active: 1 })).toThrow('Invalid workspace');
  const read = jest.mocked(load).mockClear().mockReturnValueOnce({ state: site, recovered: false });
  const app = (ready: boolean) => (
    <WorkspaceProvider ready={ready}>
      <HomeScreen />
    </WorkspaceProvider>
  );
  const view = await render(app(false));
  expect(read).toHaveBeenCalledTimes(1);
  expect(screen.queryByText('Torre')).toBeNull();
  await view.rerender(app(true));
  expect(screen.getByText('Torre')).toBeTruthy();
  expect(read).toHaveBeenCalledTimes(1);
});

it('searches beyond the first journal window and opens the right record', async () => {
  const site = finish(
    changeTask(createProject(initial, 'Torre', 'Losa'), {
      quantity: '3',
      unit: 'm²',
      note: 'Avance',
    }),
  );
  const project = site.projects[0]!;
  const sample = project.reports[0]!;
  project.reports = Array.from({ length: 10000 }, (_, i) => ({
    ...sample,
    reportId: 'report-' + i,
    note: 'Folio ' + i,
  }));
  jest.mocked(load).mockReturnValueOnce({ state: site, recovered: false });
  await render(
    <WorkspaceProvider>
      <DriveScreen />
    </WorkspaceProvider>,
  );
  await fireEvent.press(screen.getByText('Bitácora'));
  expect(screen.getByText('1–24 de 10000')).toBeTruthy();
  await fireEvent.press(screen.getByText('Siguiente'));
  expect(screen.getByText('25–48 de 10000')).toBeTruthy();
  await fireEvent.press(screen.getByText('Pág. 2 / 417'));
  const input = screen.getByLabelText('Página del 1 al 417');
  for (const invalid of ['0', '418', '1.5', '2e2']) {
    await fireEvent.changeText(input, invalid);
    expect(screen.getByRole('button', { name: 'Ir' })).toBeDisabled();
  }
  await fireEvent.changeText(input, '21');
  await fireEvent.press(screen.getByText('Ir'));
  expect(screen.getByText('481–504 de 10000')).toBeTruthy();
  await fireEvent.press(screen.getByText('Pág. 21 / 417'));
  await fireEvent.press(screen.getByText('Última'));
  expect(screen.getByText('9985–10000 de 10000')).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText('Buscar en la obra'), '  folio 9999  ');
  await fireEvent.press(screen.getByText(/Folio 9999/));
  expect(screen.getByText('Reporte')).toBeTruthy();
});

it('keeps execution and read-only permissions consistent in Dosp', async () => {
  for (const role of ['field', 'reader'] as const) {
    const site = createProject(initial, 'Torre', 'Acero');
    site.projects[0]!.history = includeTeam([], [{ name: 'Ana', role }]);
    jest
      .mocked(load)
      .mockReturnValueOnce({ state: selectProfile(site, 0, role), recovered: false });
    const view = await render(
      <WorkspaceProvider>
        <AssistantScreen />
      </WorkspaceProvider>,
    );
    expect(screen.getByText(/Ana · Acero/)).toBeTruthy();
    expect(Boolean(screen.queryByRole('button', { name: 'Registrar avance' }))).toBe(
      role === 'field',
    );
    expect(screen.queryByLabelText('Acciones de Dosp')).toBeNull();
    await fireEvent.changeText(screen.getByLabelText('Consulta'), 'Incidencias de Acero');
    await fireEvent.press(screen.getByLabelText('Consultar'));
    expect(screen.getByText(/Sin incidencias registradas/)).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Consulta'), 'Reprogramar Acero');
    await fireEvent.press(screen.getByLabelText('Consultar'));
    expect(screen.getByText(/No se realizaron cambios/)).toBeTruthy();
    await view.unmount();
  }
});

it('creates a standalone workspace, adds evidence and saves a field report', async () => {
  await render(
    <WorkspaceProvider>
      <HomeScreen />
      <FieldScreen />
      <DriveScreen />
    </WorkspaceProvider>,
  );
  const type = async (label: string, v: string) =>
    fireEvent.changeText(screen.getByLabelText(label), v);
  const press = async (name: string) => fireEvent.press(screen.getByRole('button', { name }));
  await type('Nombre de la obra', 'Torre');
  await type('Primera actividad', 'Losa');
  await press('Crear obra');
  expect(screen.getAllByText('Torre')).toHaveLength(2);
  expect(screen.getByText('Jornada')).toBeTruthy();
  await type('Cantidad', '5');
  await press('m²');
  await type('Nota de campo', 'Turno completo');
  await press('Dictar nota');
  await press('Iniciar dictado');
  await press('Detener dictado');
  expect(screen.getByLabelText('Revisar dictado').props.value).toBe('losa terminada');
  expect(screen.getByLabelText('Nota de campo').props.value).toBe('Turno completo');
  await type('Revisar dictado', 'losa lista');
  await press('Insertar texto');
  expect(screen.getByLabelText('Nota de campo').props.value).toBe('Turno completo losa lista');
  await press('Tomar foto');
  await press('Capturar');
  await press('Repetir');
  expect(screen.queryByText(/^Foto de Losa · /)).toBeNull();
  await press('Capturar');
  await press('Usar foto');
  expect(await screen.findByText(/^Foto de Losa · .*\.jpg$/)).toBeTruthy();
  await press('Adjuntar foto o PDF');
  expect(await screen.findByText('losa.pdf')).toBeTruthy();
  await press('Guardar reporte');
  expect(screen.getByText('Reporte guardado en este dispositivo.')).toBeTruthy();
  await press('Abrir en bitácora');
  expect(screen.getByText('Reporte')).toBeTruthy();
  await press('Ver foto de Losa');
  await press('2×');
  await press('Cerrar foto');
  expect(screen.getByText('Reporte')).toBeTruthy();
  expect(screen.getByLabelText('Nota de campo').props.value).toBe('');
});

it('adds a task, selects it and attaches a local document to Drive', async () => {
  await render(
    <WorkspaceProvider>
      <ScheduleScreen />
      <DriveScreen />
    </WorkspaceProvider>,
  );
  const type = async (label: string, v: string) =>
    fireEvent.changeText(screen.getByLabelText(label), v);
  const press = async (name: string) => fireEvent.press(screen.getByRole('button', { name }));
  await type('Nombre de la obra', 'Obra B');
  await type('Primera actividad', 'Losa');
  await press('Crear obra');
  await press('Crear tarea');
  await type('Nueva tarea', 'Columnas');
  await type('Responsable de actividad', 'Ana');
  expect(screen.getByText(/Se añadirá a Ana/)).toBeTruthy();
  await press('Fecha objetivo');
  await press('Mañana');
  await press('Agregar tarea');
  expect(screen.getByText('Columnas')).toBeTruthy();
  expect(screen.getByText(/· Ana/)).toBeTruthy();
  await press('Agregar archivo');
  expect(await screen.findByText('losa.pdf')).toBeTruthy();
  await press('losa.pdf');
  await press('Mover a carpeta');
  await press('Planos');
  await press('Planos');
  expect(screen.getByText('losa.pdf')).toBeTruthy();
  await type('Buscar en la obra', 'ausente');
  expect(screen.queryByText('losa.pdf')).toBeNull();
});

it('ties Dosp suggestions and next actions to the selected task', async () => {
  await render(
    <WorkspaceProvider>
      <AssistantScreen />
    </WorkspaceProvider>,
  );
  await fireEvent.changeText(screen.getByLabelText('Nombre de la obra'), 'Torre');
  await fireEvent.changeText(screen.getByLabelText('Primera actividad'), 'Losa');
  await fireEvent.press(screen.getByRole('button', { name: 'Crear obra' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Bloqueos' }));
  expect(screen.getByText('Fuente: Plan de obra · Tareas: 1')).toBeTruthy();
  expect(screen.getByText('No hay bloqueos registrados en Torre.')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Abrir plan de obra' })).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Evidencias' }));
  expect(screen.getByRole('button', { name: 'Adjuntar evidencia en campo' })).toBeTruthy();
  const press = async (name: string) => fireEvent.press(screen.getByRole('button', { name }));
  await press('Acciones de Dosp');
  await press('Objetivo');
  await fireEvent.changeText(screen.getByLabelText('Propuesta'), 'Completar el muro');
  await press('Opciones de propuesta');
  await press('Pausar');
  await press('Retomar');
  await press('Confirmar');
  expect(screen.getByText('Completar el muro')).toBeTruthy();
  await press('Opciones de propuesta');
  await press('Deshacer');
  expect(screen.getByText('Deshecho')).toBeTruthy();
  await fireEvent.changeText(
    screen.getByLabelText('Consulta'),
    'Recordatorio viernes a las 9 revisar acero',
  );
  await press('Consultar');
  await press('Hora local');
  await press('Sumar hora');
  await press('Usar hora');
  expect(screen.getByText('10:00')).toBeTruthy();
  await press('Crear recordatorio');
});

it('routes Dosp actions to their own draft and historical answers to the cited report', async () => {
  await render(
    <WorkspaceProvider>
      <AssistantScreen />
      <FieldScreen />
      <DriveScreen />
    </WorkspaceProvider>,
  );
  const press = async (name: string) => fireEvent.press(screen.getByRole('button', { name }));
  const write = async (l: string, v: string) => fireEvent.changeText(screen.getByLabelText(l), v);
  await write('Nombre de la obra', 'Torre');
  await write('Primera actividad', 'Acero');
  await press('Crear obra');
  await press('Incidencia');
  await write('Nota de campo', 'Sin acceso');
  await press('Registrar avance');
  expect(screen.getByLabelText('Nota de campo').props.value).toBe('');
  for (const note of ['Primero', 'Segundo']) {
    await write('Cantidad', '3');
    await press('m²');
    await write('Nota de campo', note);
    await press('Guardar reporte');
    if (note === 'Primero') await press('Resumen');
  }
  await press('Historial');
  await press('Pendientes · 0');
  expect(screen.getByText('Sin coincidencias')).toBeTruthy();
  await press('Historial completo');
  await write('Buscar en el historial', 'ausente');
  expect(screen.getByText('Sin coincidencias')).toBeTruthy();
  await write('Buscar en el historial', 'acero');
  expect(screen.getByText('Consulta · Resumen')).toBeTruthy();
  await press('Listo');
  expect(screen.getByText(/Fuente: Acero · Pendiente de revisión/)).toBeTruthy();
  await press('Abrir bitácora');
  expect(screen.getByText('Primero')).toBeTruthy();
  expect(screen.queryByText('Segundo')).toBeNull();
});

it('marks the current Dosp tab with a physical indicator', async () => {
  await render(<TabOrb focused={false} />);
  expect(screen.queryByTestId('current-tab', { includeHiddenElements: true })).toBeNull();
  await screen.rerender(<TabOrb focused />);
  expect(screen.getByTestId('current-tab', { includeHiddenElements: true })).toBeTruthy();
});
it('shows the dates behind repeated Dosp citations in Drive', async () => {
  const saved = finish(
    changeTask(createProject(initial, 'Sur', 'Cimbra'), {
      mode: 'Evidencia',
      files: [{ name: 'losa.pdf', image: false, uri: 'local' }],
    }),
  );
  const p = saved.projects[0]!;
  const entry = propose(saved, 'consulta', 'Resumen').projects[0]!.history![0]!;
  const dates = ['2026-05-10T12:10:00Z', '2026-05-10T12:40:00Z'];
  const state = update(saved, {
    history: dates.map((created) => ({
      ...entry,
      created,
      sourceId: p.reports[0]!.reportId,
      reference: p.reports[0]!.date,
    })),
  });
  jest.mocked(load).mockReturnValueOnce({ state, recovered: false });
  await render(
    <WorkspaceProvider>
      <DriveScreen />
    </WorkspaceProvider>,
  );
  await fireEvent.press(screen.getByText('losa.pdf'));
  const name = 'Dosp · Resumen · 2 consultas';
  await fireEvent.press(screen.getByRole('button', { name, expanded: false }));
  for (const d of dates) expect(screen.getByText(new Date(d).toLocaleString('es-MX'))).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name, expanded: true }));
  expect(screen.queryByText(new Date(dates[0]!).toLocaleString('es-MX'))).toBeNull();
});

it('switches activities inside field and finds its evidence directly in Drive', async () => {
  await render(
    <WorkspaceProvider>
      <ScheduleScreen />
      <FieldScreen />
      <DriveScreen />
    </WorkspaceProvider>,
  );
  const press = async (name: string) => fireEvent.press(screen.getByRole('button', { name }));
  const type = async (label: string, v: string) =>
    fireEvent.changeText(screen.getByLabelText(label), v);
  await type('Nombre de la obra', 'Obra');
  await type('Primera actividad', 'Colado');
  await press('Crear obra');
  await press('Crear tarea');
  await type('Nueva tarea', 'Muro');
  await press('Agregar tarea');
  await press('Cambiar');
  await press('Seleccionar Colado');
  await press('Evidencia');
  await press('Adjuntar foto o PDF');
  await press('Guardar evidencia');
  await press('losa.pdf');
  expect(screen.getByText('Ver registro')).toBeTruthy();
});

it('previews a picked schedule, rejects duplicate names and adds corrected rows together', async () => {
  const state = createProject(initial, 'Sur', 'Cimbra');
  jest.mocked(load).mockReturnValueOnce({ state, recovered: false });
  jest.mocked(pickSchedule).mockResolvedValueOnce('Tarea,Fecha\nCimbra,2027-04-01');
  await render(
    <WorkspaceProvider>
      <ScheduleScreen />
    </WorkspaceProvider>,
  );
  const press = async (name: string) => fireEvent.press(screen.getByRole('button', { name }));
  await press('Crear tarea');
  await press('Importar CSV');
  await press('Elegir archivo CSV');
  expect(screen.getByText(/Cimbra» ya existe/)).toBeTruthy();
  expect(screen.queryByText('Confirmar importación')).toBeNull();
  await fireEvent.changeText(
    screen.getByLabelText('O pega las columnas Tarea y Fecha'),
    'Tarea,Fecha\n"Acero, eje A",2027-04-01\nColado,2027-04-02',
  );
  await press('Revisar fechas');
  expect(screen.getByText('2 actividades nuevas')).toBeTruthy();
  await press('Confirmar importación');
  expect(screen.getByText('Acero, eje A')).toBeTruthy();
  expect(screen.getByText('Colado')).toBeTruthy();
  expect(screen.getByText('Cimbra')).toBeTruthy();
});
it('reviews long chains by page and finds successors without applying the draft', async () => {
  const site = createProject(initial, 'Sur', 'Cimbra');
  const tasks = Array.from({ length: 51 }, (_, i) => ({
    ...site.projects[site.active]!.tasks[0]!,
    title: i ? 'Sector ' + i : 'Cimbra',
    activityId: 'activity-' + i,
    after: i ? ['activity-' + (i - 1)] : [],
    owner: i === 32 ? 'Ángel' : 'Clara',
    due: nextDate(today(), i),
  }));
  const state = update(site, { tasks });
  jest.mocked(load).mockReturnValueOnce({ state, recovered: false });
  await render(
    <WorkspaceProvider>
      <ScheduleScreen />
    </WorkspaceProvider>,
  );
  await fireEvent.press(screen.getByText('Cimbra'));
  const press = async (name: string) => fireEvent.press(screen.getByRole('button', { name }));
  await press('Fecha objetivo');
  await press('Mañana');
  expect(screen.getByText('50 sucesoras cambian de fecha')).toBeTruthy();
  expect(screen.getByText(/^Sector 50 · .*→/)).toBeTruthy();
  await press('Revisar sucesoras');
  expect(screen.getByText('1–24 de 50')).toBeTruthy();
  expect(screen.queryByText(/^Sector 32 · .*→/)).toBeNull();
  const pages = within(screen.getByTestId('successor-pages'));
  await fireEvent.press(pages.getByRole('button', { name: 'Siguiente' }));
  expect(screen.getByText('25–48 de 50')).toBeTruthy();
  await fireEvent.changeText(
    screen.getByPlaceholderText('Actividad, responsable o frente'),
    'angel',
  );
  expect(screen.getByText(/^Sector 32 · .*→/)).toBeTruthy();
  expect(screen.queryByText(/^Sector 33 · .*→/)).toBeNull();
  await press('Volver');
  await press('Descartar fecha');
  expect(screen.queryByText('Revisar sucesoras')).toBeNull();
});
it('previews a field date and allows cancellation before changing the plan', async () => {
  const site = createProject(initial, 'Sur', 'Cimbra');
  jest.mocked(load).mockReturnValueOnce({ state: site, recovered: false });
  await render(
    <WorkspaceProvider>
      <ScheduleScreen />
    </WorkspaceProvider>,
  );
  await fireEvent.press(screen.getByText('Cimbra'));
  const press = async (name: string) => fireEvent.press(screen.getByRole('button', { name }));
  await press('Fecha objetivo');
  await press('Mañana');
  expect(screen.getByText('Aplicar fecha')).toBeTruthy();
  await press('Descartar fecha');
  expect(screen.queryByText('Aplicar fecha')).toBeNull();
  await press('Fecha objetivo');
  await press('Mañana');
  await press('Aplicar fecha');
  expect(screen.queryByText('Descartar fecha')).toBeNull();
});
it('reviews pending work separately and simulates a delay without publishing it', async () => {
  const site = changeTask(createProject(initial, 'Sur', 'Cimbra'), {
    due: '2099-01-02',
    owner: 'Clara',
  });
  jest.mocked(load).mockReturnValueOnce({ state: site, recovered: false });
  await render(
    <WorkspaceProvider>
      <ScheduleScreen />
    </WorkspaceProvider>,
  );
  await fireEvent.press(screen.getByText('Revisión'));
  expect(screen.getByText('0 actividades')).toBeTruthy();
  await fireEvent.press(screen.getByText('Agenda'));
  await fireEvent.press(screen.getByText('Cimbra'));
  await fireEvent.press(screen.getByText('Dosp · Simular retraso'));
  await fireEvent.press(screen.getByText('3 días'));
  expect(screen.getByText(/desplazaría 3 días/)).toBeTruthy();
  expect(screen.queryByText('Aplicar fecha')).toBeNull();
});
it('separates finished work from open work and upcoming deadlines', async () => {
  const state = createProject(initial, 'Valle', 'Trazo');
  const tasks = state.projects[0]!.tasks;
  tasks.push(
    { ...tasks[0]!, title: 'Cimbra', due: nextDate(today(), 3) },
    { ...tasks[0]!, title: 'Colado', due: '2020-01-01', done: true },
  );
  jest.mocked(load).mockReturnValueOnce({ state, recovered: false });
  await render(
    <WorkspaceProvider>
      <HomeScreen />
    </WorkspaceProvider>,
  );
  expect(screen.queryByText('Colado')).toBeNull();
  await fireEvent.press(screen.getByText('7 días'));
  expect(screen.getByText('Cimbra')).toBeTruthy();
  await fireEvent.press(screen.getByText('Terminadas'));
  expect(screen.getByText('Colado')).toBeTruthy();
  expect(screen.queryByText('Cimbra')).toBeNull();
});

it('filters sites, persists a favorite and separates creating from switching', async () => {
  const pair = createProject(createProject(initial, 'Torre Norte', 'Colado'), 'Valle', 'Trazo');
  jest.mocked(load).mockReturnValueOnce({ state: pair, recovered: false });
  await render(
    <WorkspaceProvider>
      <HomeScreen />
    </WorkspaceProvider>,
  );
  const press = async (name: string | RegExp) =>
    fireEvent.press(screen.getByRole('button', { name }));
  await press('Obras');
  expect(screen.queryByLabelText('Nombre de la obra')).toBeNull();
  await press('Favorita · Torre Norte');
  await press('Nueva obra');
  expect(screen.getByLabelText('Nombre de la obra')).toBeTruthy();
  await press('Volver a mis obras');
  expect(
    screen.getByRole('button', { name: 'Favorita · Torre Norte' }).props.accessibilityState
      .selected,
  ).toBe(true);
  await fireEvent.changeText(screen.getByLabelText('Buscar obra'), 'Cólado torre');
  expect(screen.queryByText('Valle')).toBeNull();
  await press(/^Torre Norte,/);
  expect(screen.getByText('Torre Norte')).toBeTruthy();
});

it('pages the measurements of an assigned front without exposing another activity', async () => {
  const site = finish(
    changeTask(createProject(initial, 'Torre', 'Losa'), {
      quantity: '3',
      unit: 'm²',
      note: 'Avance',
    }),
  );
  const project = site.projects[0]!;
  project.history = includeTeam([], [{ name: 'Ana', role: 'field' }]);
  project.tasks[0]!.owner = 'Ana';
  const sample = project.reports[0]!;
  project.reports = Array.from({ length: 10 }, (_, i) => ({ ...sample, reportId: 'report-' + i }));
  jest
    .mocked(load)
    .mockReturnValueOnce({ state: selectProfile(site, 0, 'field'), recovered: false });
  await render(
    <WorkspaceProvider>
      <AssistantScreen />
    </WorkspaceProvider>,
  );
  await fireEvent.press(screen.getByText('Solo mi frente'));
  expect(screen.getByText(/30 m²/)).toBeTruthy();
  await fireEvent.press(screen.getByText('Revisar 10 registros'));
  expect(screen.getByText('2–7 de 10')).toBeTruthy();
  await fireEvent.press(screen.getByText('Siguientes'));
  expect(screen.getByText('8–10 de 10')).toBeTruthy();
  await fireEvent.press(screen.getByText('Anteriores'));
  expect(screen.getByText('2–7 de 10')).toBeTruthy();
});

it('separates the review queue from approved reports without clearing a search', async () => {
  const site = finish(
    changeTask(createProject(initial, 'Torre', 'Losa'), {
      quantity: '3',
      unit: 'm²',
      note: 'Losa norte',
    }),
  );
  const project = site.projects[0]!;
  const row = project.reports[0]!;
  project.reports.push({
    ...row,
    reportId: 'closed-2',
    note: 'Losa sur',
    shiftLog: { equipment: 'Grúa móvil' },
    reviews: [{ status: 'Aprobado', date: row.date, note: 'OK' }],
  });
  jest.mocked(load).mockReturnValueOnce({ state: site, recovered: false });
  await render(
    <WorkspaceProvider>
      <DriveScreen />
    </WorkspaceProvider>,
  );
  await fireEvent.press(screen.getByText('Bitácora'));
  await fireEvent.changeText(screen.getByLabelText('Buscar en la obra'), 'Losa');
  await fireEvent.press(screen.getByText('Por revisar'));
  expect(screen.getByText(/Losa norte/)).toBeTruthy();
  expect(screen.queryByText(/Losa sur/)).toBeNull();
  await fireEvent.press(screen.getByText('Cerrados'));
  expect(screen.getByText(/Losa sur/)).toBeTruthy();
  expect(screen.queryByText(/Losa norte/)).toBeNull();
  await fireEvent.changeText(screen.getByLabelText('Buscar en la obra'), 'grua movil');
  expect(screen.getByText(/Losa sur/)).toBeTruthy();
  expect(screen.queryByText('Agregar archivo')).toBeNull();
  await fireEvent.press(screen.getByText('Archivos'));
  expect(screen.getByDisplayValue('grua movil')).toBeTruthy();
});

it('encuentra la última actividad de jornada por responsable y conserva su índice', async () => {
  const state = createProject(initial, 'Norte', 'Colado');
  const project = state.projects[0]!;
  project.tasks = Array.from({ length: 5000 }, (_, i) => ({
    ...project.tasks[0]!,
    activityId: 't' + i,
    title: 'Colado ' + i,
    owner: i === 4999 ? 'María' : 'Ana',
    due: '',
    blocked: false,
  }));
  jest.mocked(load).mockReturnValueOnce({ state, recovered: false });
  await render(
    <WorkspaceProvider>
      <HomeScreen />
    </WorkspaceProvider>,
  );
  expect(screen.queryByText('Colado 3')).toBeNull();
  await fireEvent.press(screen.getByText('Ver las 5000 actividades'));
  await fireEvent.changeText(screen.getByLabelText('Actividad o responsable'), ' maria ');
  expect(screen.getByText('1 de 5000')).toBeTruthy();
  await fireEvent.press(screen.getByText('Colado 4999'));
  expect(screen.getByText('Continúa con Colado 4999')).toBeTruthy();
});

it('consulta el avance anterior en tableta sin perder la nota actual', async () => {
  const wide = jest
    .spyOn(Dimensions, 'get')
    .mockReturnValue({ width: 1200, height: 800, fontScale: 1, scale: 1 });
  try {
    const state = finish(
      changeTask(createProject(initial, 'Sur', 'Losa'), {
        quantity: '7',
        unit: 'm²',
        note: 'Tramo anterior',
      }),
    );
    jest.mocked(load).mockReturnValueOnce({ state, recovered: false });
    await render(
      <WorkspaceProvider>
        <FieldScreen />
      </WorkspaceProvider>,
    );
    await fireEvent.changeText(screen.getByLabelText('Nota de campo'), 'Tramo en proceso');
    await fireEvent.press(screen.getByText('Avance · 7 m²'));
    expect(screen.getByText('Tramo anterior')).toBeTruthy();
    expect(screen.getByDisplayValue('Tramo en proceso')).toBeTruthy();
  } finally {
    wide.mockRestore();
  }
});

it('ordena los tres últimos reportes por instante sin alterar el registro original', () => {
  const state = finish(
    changeTask(createProject(initial, 'Sur', 'Losa'), { note: 'Losa', quantity: '7', unit: 'm²' }),
  );
  const reports = [1, 4, 2, 5, 3].map((day) => ({
    ...state.projects[0]!.reports[0]!,
    date: '2026-01-0' + day,
    note: String(day),
  }));
  expect(recentReports(reports).map((r) => r.note)).toEqual(['5', '4', '3']);
  expect(reports[0]?.note).toBe('1');
});

it('mantiene la búsqueda y el mensaje en curso al consultar otra respuesta de la misma actividad', async () => {
  const wide = jest
    .spyOn(Dimensions, 'get')
    .mockReturnValue({ width: 1200, height: 800, fontScale: 1, scale: 1 });
  try {
    const state = createProject(initial, 'Sur', 'Losa');
    jest.mocked(load).mockReturnValueOnce({ state, recovered: false });
    await render(
      <WorkspaceProvider>
        <AssistantScreen />
      </WorkspaceProvider>,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Resumen' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Bloqueos' }));
    await fireEvent.changeText(screen.getByLabelText('Consulta'), 'Pendiente de enviar');
    await fireEvent.changeText(screen.getByLabelText('Buscar en el historial'), 'resumen');
    await fireEvent.press(screen.getByText('Consulta · Resumen'));
    expect(screen.getByDisplayValue('resumen')).toBeTruthy();
    expect(screen.getByDisplayValue('Pendiente de enviar')).toBeTruthy();
  } finally {
    wide.mockRestore();
  }
});

it('separa los mensajes sin enviar de distintas actividades al abrir el historial', async () => {
  const wide = jest
    .spyOn(Dimensions, 'get')
    .mockReturnValue({ width: 1200, height: 800, fontScale: 1, scale: 1 });
  try {
    const first = propose(createProject(initial, 'Sur', 'Acero'), 'consulta', 'Consulta acero');
    const second = propose(addTask(first, 'Losa', ''), 'consulta', 'Consulta losa');
    const state = update(second, { selected: 0 });
    jest.mocked(load).mockReturnValueOnce({ state, recovered: false });
    await render(
      <WorkspaceProvider>
        <AssistantScreen />
      </WorkspaceProvider>,
    );
    await fireEvent.changeText(screen.getByLabelText('Consulta'), 'Solo acero');
    await fireEvent.press(screen.getByText('Consulta · Consulta losa'));
    expect(screen.getByLabelText('Consulta').props.value).toBe('');
    await fireEvent.press(screen.getByText('Consulta · Consulta acero'));
    expect(screen.getByDisplayValue('Solo acero')).toBeTruthy();
  } finally {
    wide.mockRestore();
  }
});

it('mantiene la semana visible y separa el frente de cada actividad en tableta', async () => {
  const wide = jest
    .spyOn(Dimensions, 'get')
    .mockReturnValue({ width: 1200, height: 800, fontScale: 1, scale: 1 });
  try {
    const state = addTask(createProject(initial, 'Sur', 'Acero'), 'Losa', today());
    jest.mocked(load).mockReturnValueOnce({ state, recovered: false });
    await render(
      <WorkspaceProvider>
        <ScheduleScreen />
      </WorkspaceProvider>,
    );
    await fireEvent.changeText(screen.getByLabelText('Frente'), 'Sin aplicar');
    await fireEvent.press(screen.getByText('Acero'));
    expect(screen.getByLabelText('Frente').props.value).toBe('');
    await fireEvent.press(screen.getByText('Semana siguiente'));
    expect(screen.getByText(/← Ver semana/)).toBeTruthy();
    await fireEvent.press(screen.getByText(/← Ver semana/));
    expect(screen.queryByText(/← Ver semana/)).toBeNull();
  } finally {
    wide.mockRestore();
  }
});

it('mantiene el orden del programa en Semana aunque la primera entrega sea posterior', async () => {
  const wide = jest
    .spyOn(Dimensions, 'get')
    .mockReturnValue({ width: 1200, height: 800, fontScale: 1, scale: 1 });
  try {
    const first = changeTask(createProject(initial, 'Sur', 'Colado A'), {
      due: nextDate(today(), 3),
    });
    const state = addTask(first, 'Colado B', today());
    jest.mocked(load).mockReturnValueOnce({ state, recovered: false });
    await render(
      <WorkspaceProvider>
        <ScheduleScreen />
      </WorkspaceProvider>,
    );
    const rows = screen.getAllByRole('button', { name: /^Colado [AB],/ });
    expect(rows[0]?.props.accessibilityLabel).toContain('Colado A');
    expect(rows[1]?.props.accessibilityLabel).toContain('Colado B');
  } finally {
    wide.mockRestore();
  }
});

it('mantiene la lista visible al abrir otro reporte en tableta y distingue registros simultáneos', async () => {
  const wide = jest
    .spyOn(Dimensions, 'get')
    .mockReturnValue({ width: 1200, height: 800, fontScale: 1, scale: 1 });
  try {
    const state = finish(
      changeTask(createProject(initial, 'Sur', 'Losa'), {
        note: 'Anterior',
        quantity: '3',
        unit: 'm²',
      }),
    );
    const project = state.projects[0]!;
    project.reports.push({ ...project.reports[0]!, note: 'Segundo', reportId: 'otro' });
    jest.mocked(load).mockReturnValueOnce({ state, recovered: false });
    await render(
      <WorkspaceProvider>
        <DriveScreen />
      </WorkspaceProvider>,
    );
    await fireEvent.press(screen.getByText('Bitácora'));
    await fireEvent.press(screen.getByRole('button', { name: /Losa · 3 m², .*Segundo/ }));
    expect(screen.getByText('Segundo')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: /Losa · 3 m², .*Anterior/ }));
    expect(screen.getByText('Anterior')).toBeTruthy();
    expect(screen.queryByText('Segundo')).toBeNull();
  } finally {
    wide.mockRestore();
  }
});

it('separates paused Dosp schedule proposals from reminders on the workday', async () => {
  const start = changeTask(createProject(initial, 'Torre', 'Cimbra'), { due: '2026-12-21' });
  const state = transition(propose(start, 'fecha', 'Reprogramar Cimbra 2026-12-24'), 0, 'paused');
  jest.mocked(load).mockReturnValueOnce({ state, recovered: false });
  await render(
    <WorkspaceProvider>
      <HomeScreen />
    </WorkspaceProvider>,
  );
  expect(screen.getByText('Propuestas de Dosp')).toBeTruthy();
  expect(screen.getByText('En pausa · Retomar')).toBeTruthy();
});

it('reviews unassigned work and compares versions without moving the field date', async () => {
  const state = changeTask(createProject(initial, 'Oeste', 'Cimbra'), { due: '2099-01-02' });
  const p = state.projects[0]!;
  p.planning = {
    scenarios: [
      {
        name: 'Propuesta',
        created: '2026-12-21',
        dates: [{ id: p.tasks[0]!.activityId ?? 'Cimbra', title: 'Cimbra', due: '2099-01-04' }],
      },
    ],
  };
  jest.mocked(load).mockReturnValueOnce({ state, recovered: false });
  await render(
    <WorkspaceProvider>
      <ScheduleScreen />
    </WorkspaceProvider>,
  );
  await fireEvent.press(screen.getByText('Revisión'));
  expect(screen.getByText('1 actividad')).toBeTruthy();
  expect(screen.getByText(/Sin responsable/)).toBeTruthy();
  await fireEvent.press(screen.getByText('Versiones del programa'));
  expect(screen.getByText('Cimbra · +2 días')).toBeTruthy();
  expect(p.tasks[0]!.due).toBe('2099-01-02');
});

it('folds a whole work front on mobile', async () => {
  const state = changeTask(createProject(initial, 'Puente', 'Cimbra'), {
    plan: { front: 'Estructura / Eje 1' },
  });
  jest.mocked(load).mockReturnValueOnce({ state, recovered: false });
  await render(
    <WorkspaceProvider>
      <ScheduleScreen />
    </WorkspaceProvider>,
  );
  await fireEvent.press(screen.getByText('Frentes'));
  await fireEvent.press(screen.getByText(/▾ Estructura/));
  expect(screen.queryByText('Cimbra')).toBeNull();
  await fireEvent.press(screen.getByText(/▸ Estructura/));
  expect(screen.getByText('Cimbra')).toBeTruthy();
});

it('opens a matching journal source from home without confusing simultaneous entries', async () => {
  const site = finish(
    changeTask(createProject(initial, 'Torre', 'Colado'), {
      quantity: '3',
      unit: 'm²',
      note: 'Medición sur',
    }),
  );
  const p = site.projects[0]!;
  const report = p.reports[0]!;
  p.reports = [
    { ...report, note: 'Apoyo norte', reportId: 'report-a' },
    { ...report, reportId: 'report-b' },
  ];
  jest.mocked(load).mockReturnValueOnce({ state: site, recovered: false });
  await render(
    <WorkspaceProvider>
      <HomeScreen />
      <DriveScreen />
    </WorkspaceProvider>,
  );
  await fireEvent.press(screen.getByRole('button', { name: 'Buscar en la obra' }));
  await fireEvent.changeText(screen.getByLabelText('Actividad, parte o archivo'), 'sur medicion');
  await fireEvent.press(await screen.findByText(/Partes · 3 m² · Medición sur/));
  expect(screen.getByText('Reporte')).toBeTruthy();
  expect(screen.getByText('Medición sur')).toBeTruthy();
});

it('finds a CSV revision from home and reads the original cell address', async () => {
  const site = createProject(initial, 'Estación', 'Colado');
  site.projects[0]!.documents = [2, 1].map((version) => ({
    name: 'Control 49.csv',
    image: false,
    uri: 'local-' + version,
    version,
  }));
  jest.mocked(load).mockReturnValueOnce({ state: site, recovered: false });
  await render(
    <WorkspaceProvider>
      <HomeScreen />
      <DriveScreen />
    </WorkspaceProvider>,
  );
  await fireEvent.press(screen.getByRole('button', { name: 'Buscar en la obra' }));
  await fireEvent.changeText(screen.getByLabelText('Actividad, parte o archivo'), '49.csv');
  await fireEvent.press(await screen.findByText('Archivos · v2'));
  await fireEvent.press(screen.getByText('Consultar tabla'));
  expect(await screen.findByLabelText('B2 148')).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText('Buscar en la tabla'), '148');
  expect(screen.getByText('B2')).toBeTruthy();
  expect(screen.queryByText('Cantidad')).toBeNull();
});

it.each([
  ['Inicio', HomeScreen, /Valle · /],
  ['Campo', FieldScreen, /Trazo · Valle · Campo/],
  ['Dosp', AssistantScreen, /Dosp · Valle · Trazo/],
  ['Plan', ScheduleScreen, /Plan de obra · Valle/],
  ['Drive', DriveScreen, /Drive · Valle/],
] as const)('gives %s a focusable heading with its working context', async (_name, Page, name) => {
  const site = createProject(initial, 'Valle', 'Trazo');
  jest.mocked(load).mockReturnValueOnce({ state: site, recovered: false });
  await render(
    <WorkspaceProvider>
      <Page />
    </WorkspaceProvider>,
  );
  expect(screen.getByRole('header', { name }).props.focusable).toBe(true);
});

it.each([
  [true, false, false],
  [false, true, false],
  [false, false, true],
])(
  'respects screen reader %s and reduced motion %s before animating Dosp',
  async (reading, reduced, animates) => {
    const reader = jest
      .spyOn(AccessibilityInfo, 'isScreenReaderEnabled')
      .mockResolvedValue(reading);
    const motion = jest
      .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
      .mockResolvedValue(reduced);
    const loop = jest.spyOn(Animated, 'loop');
    let release: (() => void) | undefined;
    jest.mocked(useFocusEffect).mockImplementationOnce((callback) => {
      const cleanup = callback();
      if (typeof cleanup === 'function') release = cleanup;
    });
    try {
      await render(<Orb />);
      expect(loop).toHaveBeenCalledTimes(animates ? 1 : 0);
    } finally {
      await act(async () => {
        release?.();
      });
      loop.mockRestore();
      motion.mockRestore();
      reader.mockRestore();
    }
  },
);
