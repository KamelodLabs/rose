/**
 * Local demo fixtures for mobileRose. No API, persistence or live data.
 */

export const user = {
  firstName: 'Mariana',
  fullName: 'Mariana Quiroz',
  initials: 'MQ',
  role: 'Gerencia de obra',
};

export const project = {
  name: 'Torre Alba Norte',
  location: 'Monterrey, N.L.',
  phase: 'Estructura',
  physical: 63.7,
  financial: 60.2,
  deviation: -3.5,
  updated: 'Hoy, 09:42',
};

export const syncStatus = {
  state: 'Sin conexión',
  detail: 'Última sincronización 09:42',
  queue: '3 reportes en cola local',
};

export const criticalAlert = {
  severity: 'Crítica',
  title: 'Colado N-04 sin evidencia completa',
  body: 'Faltan 5 de 9 tomas requeridas para cerrar la bitácora del colado.',
  time: 'Hace 42 min',
};

export const quickActions = [
  { label: 'Reportar avance', icon: 'plus', href: '/campo' },
  { label: 'Ver programa', icon: 'layers', href: '/programa' },
  { label: 'Subir evidencia', icon: 'upload', href: '/drive' },
  { label: 'Abrir asistente', icon: 'chart-line', href: '/asistente' },
] as const;

export const bitacora = [
  {
    id: 'bt-01',
    author: 'Selene Cárdenas',
    time: '07:40',
    body: 'Se rechazaron 3 paquetes de acero por oxidación superficial en el eje C.',
    capture: 'Foto y audio 1:12',
  },
  {
    id: 'bt-02',
    author: 'Efraín Nájera',
    time: '09:15',
    body: 'Inició el colado de losa N-04. La bomba llegó 35 min tarde.',
    capture: '6 fotos y geo',
  },
  {
    id: 'bt-03',
    author: 'Alicia Bermúdez',
    time: '11:05',
    body: 'Filtración en muro de contención norte. Se bloquea excavación contigua.',
    capture: 'Audio 2:08',
  },
];

export const miniCurve = [
  { label: 'S10', physical: 50.6, financial: 47.8 },
  { label: 'S11', physical: 55.1, financial: 51.9 },
  { label: 'S12', physical: 58.7, financial: 55.1 },
  { label: 'S13', physical: 61.2, financial: 57.4 },
  { label: 'S14', physical: 62.8, financial: 59.2 },
  { label: 'S15', physical: 63.7, financial: 60.2 },
];

export const milestones = [
  {
    id: 'ms-01',
    name: 'Estructura, nivel 6',
    window: '23 nov - 09 dic',
    progress: 58,
    status: 'En riesgo',
  },
  {
    id: 'ms-02',
    name: 'Instalaciones, núcleo',
    window: '24 nov - 18 dic',
    progress: 41,
    status: 'En curso',
  },
  {
    id: 'ms-03',
    name: 'Fachada poniente',
    window: '28 nov - 22 dic',
    progress: 12,
    status: 'En riesgo',
  },
  {
    id: 'ms-04',
    name: 'Entrega parcial, sector norte',
    window: '05 ene - 22 ene',
    progress: 0,
    status: 'Pendiente',
  },
];

export const curing = {
  title: 'Curado de concreto, eje C',
  detail: 'Fraguado inicial 8 h. Curado húmedo 7 días. Liberación de cimbra el 18 dic.',
  temperature: '19.4 °C',
};

export type EvidenceKind = 'photo' | 'audio' | 'geo';

export const evidenceLabel: Record<EvidenceKind, string> = {
  photo: 'Foto',
  audio: 'Audio',
  geo: 'Geo',
};

export type MobileTask = {
  id: string;
  title: string;
  detail: string;
  area: string;
  assignee: string;
  due: string;
  status: 'Pendiente' | 'En curso' | 'Bloqueada' | 'Validada';
  evidence: EvidenceKind[];
};

export const tasks: MobileTask[] = [
  {
    id: 'mt-01',
    title: 'Habilitar acero de refuerzo, eje D',
    detail: 'Armado de columnas D-4 a D-8 con acero fy 4200.',
    area: 'Estructura, nivel 5',
    assignee: 'Cuadrilla 4',
    due: '02 dic',
    status: 'Pendiente',
    evidence: ['photo', 'geo'],
  },
  {
    id: 'mt-02',
    title: 'Colado de losa N-04',
    detail: 'Bomba en sitio. Falta cierre fotográfico de 5 tomas.',
    area: 'Estructura, nivel 6',
    assignee: 'Cuadrilla 4',
    due: 'Hoy',
    status: 'En curso',
    evidence: ['photo', 'audio', 'geo'],
  },
  {
    id: 'mt-03',
    title: 'Montaje de ductos HVAC',
    detail: 'Tramo poniente. Coordinar con fachada para izaje.',
    area: 'Instalaciones, nivel 3',
    assignee: 'Cuadrilla 7',
    due: '04 dic',
    status: 'En curso',
    evidence: ['photo'],
  },
  {
    id: 'mt-04',
    title: 'Fachada poniente: acceso restringido',
    detail: 'El montaje bloquea el paso peatonal. Falta plan de izaje.',
    area: 'Fachada, crujía poniente',
    assignee: 'Héctor Villalobos',
    due: '06 dic',
    status: 'Bloqueada',
    evidence: ['photo', 'audio'],
  },
  {
    id: 'mt-05',
    title: 'Curado de concreto, eje C',
    detail: 'Curado húmedo de 7 días. Registro cada 8 h.',
    area: 'Estructura, nivel 6',
    assignee: 'Selene Cárdenas',
    due: '02 dic',
    status: 'Bloqueada',
    evidence: ['photo', 'geo'],
  },
  {
    id: 'mt-06',
    title: 'Acero de columnas A1 a A4',
    detail: 'Armado revisado contra plano R3. Liberado por residencia.',
    area: 'Estructura, nivel 5',
    assignee: 'Cuadrilla 4',
    due: '28 nov',
    status: 'Validada',
    evidence: ['photo', 'geo'],
  },
];

export const folders = [
  { id: 'fd-01', name: 'Planos contractuales', files: '128 archivos', permission: 'Privado' },
  { id: 'fd-02', name: 'Evidencia de campo', files: '1,486 archivos', permission: 'Lectura' },
  { id: 'fd-03', name: 'Actas y bitácora', files: '64 archivos', permission: 'Editable' },
  { id: 'fd-04', name: 'Especificaciones', files: '37 archivos', permission: 'Lectura' },
];

export const documents = [
  {
    id: 'doc-01',
    name: 'Plano estructural R4',
    detail: 'PDF · 18.4 MB',
    permission: 'Lectura',
    updated: 'Hoy, 09:12',
  },
  {
    id: 'doc-02',
    name: 'Bitácora de obra, 21 nov',
    detail: 'PDF · 3.1 MB',
    permission: 'Editable',
    updated: 'Ayer, 19:26',
  },
  {
    id: 'doc-03',
    name: 'Evidencia colado N-04',
    detail: 'ZIP · 412 MB',
    permission: 'Privado',
    updated: 'Hoy, 08:47',
  },
  {
    id: 'doc-04',
    name: 'Contrato marco de obra',
    detail: 'PDF · 6.8 MB',
    permission: 'Privado',
    updated: '12 nov, 11:03',
  },
];

export const recentEvidence = [
  { id: 'ev-01', title: '9 fotos, colado N-04', meta: 'Cuadrilla 4 · 09:38' },
  { id: 'ev-02', title: 'Audio 1:12, acero eje C', meta: 'Selene Cárdenas · 07:41' },
  { id: 'ev-03', title: 'Geo, acceso norte', meta: 'Alicia Bermúdez · 07:06' },
];

export const assistantInsights = [
  {
    id: 'ai-01',
    title: 'Dos frentes explican el desfase',
    body: 'Suministro de concreto y liberación de planos concentran 62% del retraso semanal.',
  },
  {
    id: 'ai-02',
    title: 'El curado mueve la ruta crítica',
    body: 'Liberar cimbra 12 h antes no compromete la resistencia de diseño.',
  },
  {
    id: 'ai-03',
    title: 'Evidencia incompleta',
    body: 'La bitácora del colado N-04 tiene 4 de 9 tomas geolocalizadas.',
  },
];

export const delayPatterns = [
  {
    id: 'dp-01',
    title: 'Suministro de concreto',
    detail: '3 llegadas fuera de ventana en 15 días.',
    impact: '5.5 días de impacto',
    trend: 'Aumenta',
  },
  {
    id: 'dp-02',
    title: 'Liberación de planos',
    detail: 'Revisiones R3 y R4 sin acuse de residencia.',
    impact: '3.0 días de impacto',
    trend: 'Estable',
  },
  {
    id: 'dp-03',
    title: 'Acceso a fachada',
    detail: 'Cierre del acceso norte por izaje de paneles.',
    impact: '2.5 días de impacto',
    trend: 'Baja',
  },
];

export const assistantSources = [
  'Bitácora, 14 entradas',
  'Reportes de campo, 22 archivos',
  'Programa, revisión 18',
];

export const promptSuggestions = [
  'Resume la bitácora de los últimos 3 días',
  'Explica el desfase de la fachada poniente',
  'Prepara el reporte ejecutivo de noviembre',
];
