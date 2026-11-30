/**
 * Local demo fixtures. No backend, API, persistence or live data is involved.
 * Values are intentionally non-round so the shell reads like an operating product.
 */

export type ProjectStatus = 'En obra' | 'En riesgo' | 'En pausa';

export type Project = {
  id: string;
  name: string;
  location: string;
  phase: string;
  physical: number;
  financial: number;
  deviation: number;
  status: ProjectStatus;
  updated: string;
};

export const projects: Project[] = [
  {
    id: 'torre-alba-norte',
    name: 'Torre Alba Norte',
    location: 'Monterrey, N.L.',
    phase: 'Estructura',
    physical: 63.7,
    financial: 60.2,
    deviation: -3.5,
    status: 'En riesgo',
    updated: 'Hoy, 09:42',
  },
  {
    id: 'parque-logistico-xalapa',
    name: 'Parque Logístico Xalapa',
    location: 'Xalapa, Ver.',
    phase: 'Acabados',
    physical: 81.6,
    financial: 84.1,
    deviation: 2.5,
    status: 'En obra',
    updated: 'Hoy, 08:18',
  },
  {
    id: 'hospital-san-jeronimo',
    name: 'Hospital San Jerónimo',
    location: 'Puebla, Pue.',
    phase: 'Instalaciones',
    physical: 47.9,
    financial: 45.3,
    deviation: -2.6,
    status: 'En obra',
    updated: 'Ayer, 18:05',
  },
  {
    id: 'ptar-atotonilco',
    name: 'Ampliación PTAR Atotonilco',
    location: 'Atotonilco, Hgo.',
    phase: 'Cimentación',
    physical: 22.8,
    financial: 25.4,
    deviation: 2.6,
    status: 'En pausa',
    updated: '24 nov, 16:31',
  },
];

const [firstProject] = projects;
if (!firstProject) throw new Error('Demo projects fixture is empty');
export const activeProject: Project = firstProject;

export type Kpi = {
  label: string;
  value: string;
  detail: string;
  tone: 'primary' | 'accent' | 'danger' | 'neutral';
};

export const projectKpis: Kpi[] = [
  {
    label: 'Avance físico',
    value: '63.7%',
    detail: '+4.2 pp contra el corte anterior',
    tone: 'primary',
  },
  {
    label: 'Avance financiero',
    value: '60.2%',
    detail: 'Ejercido contra presupuesto autorizado',
    tone: 'accent',
  },
  {
    label: 'Desviación de avance',
    value: '-3.5 pp',
    detail: 'Físico por debajo de lo financiado',
    tone: 'danger',
  },
  {
    label: 'Hitos en riesgo',
    value: '2 de 14',
    detail: 'Colado N-04 y fachada poniente',
    tone: 'neutral',
  },
];

export type CurvePoint = {
  label: string;
  physical: number;
  financial: number;
};

export const sCurve: CurvePoint[] = [
  { label: 'S1', physical: 2.1, financial: 1.6 },
  { label: 'S2', physical: 5.4, financial: 4.8 },
  { label: 'S3', physical: 9.8, financial: 8.9 },
  { label: 'S4', physical: 14.3, financial: 13.1 },
  { label: 'S5', physical: 19.7, financial: 18.2 },
  { label: 'S6', physical: 25.2, financial: 23.9 },
  { label: 'S7', physical: 31.8, financial: 30.4 },
  { label: 'S8', physical: 38.4, financial: 36.9 },
  { label: 'S9', physical: 44.9, financial: 42.4 },
  { label: 'S10', physical: 50.6, financial: 47.8 },
  { label: 'S11', physical: 55.1, financial: 51.9 },
  { label: 'S12', physical: 58.7, financial: 55.1 },
  { label: 'S13', physical: 61.2, financial: 57.4 },
  { label: 'S14', physical: 62.8, financial: 59.2 },
  { label: 'S15', physical: 63.7, financial: 60.2 },
];

export type CriticalPathItem = {
  id: string;
  activity: string;
  owner: string;
  window: string;
  impact: string;
  status: 'Crítico' | 'En riesgo' | 'En curso';
};

export const criticalPath: CriticalPathItem[] = [
  {
    id: 'cp-01',
    activity: 'Cimbra y colado de losa N-04, nivel 6',
    owner: 'Cuadrilla 4, estructura',
    window: 'Vence 02 dic',
    impact: 'Retrasa instalación hidráulica 2 d',
    status: 'Crítico',
  },
  {
    id: 'cp-02',
    activity: 'Curado húmedo de concreto, eje C',
    owner: 'Selene Cárdenas',
    window: 'Inicia en 6 h',
    impact: 'Libera cimbra el 18 dic',
    status: 'En curso',
  },
  {
    id: 'cp-03',
    activity: 'Montaje de fachada poniente',
    owner: 'Héctor Villalobos',
    window: 'Vence 06 dic',
    impact: 'Acceso norte restringido',
    status: 'En riesgo',
  },
  {
    id: 'cp-04',
    activity: 'Prueba hidráulica, núcleo de servicio',
    owner: 'Cuadrilla 7, instalaciones',
    window: 'Vence 11 dic',
    impact: 'Sin holgura disponible',
    status: 'Crítico',
  },
];

export type AlertSeverity = 'critical' | 'high' | 'info';

export type Alert = {
  id: string;
  severity: AlertSeverity;
  title: string;
  body: string;
  segment: string;
  time: string;
  project: string;
  status: 'Abierta' | 'En revisión' | 'Resuelta';
};

export const alertSeverityLabel: Record<AlertSeverity, string> = {
  critical: 'Crítica',
  high: 'Alta',
  info: 'Informativa',
};

export const alerts: Alert[] = [
  {
    id: 'al-01',
    severity: 'critical',
    title: 'Colado N-04 sin evidencia fotográfica completa',
    body: 'Faltan 5 de 9 tomas requeridas para cerrar la bitácora del colado.',
    segment: 'Residencia de obra',
    time: 'Hace 42 min',
    project: 'Torre Alba Norte',
    status: 'Abierta',
  },
  {
    id: 'al-02',
    severity: 'high',
    title: 'Consumo de acero 6.8% arriba del presupuesto',
    body: 'El acumulado del eje D supera la explosión de insumos aprobada.',
    segment: 'Superintendencia',
    time: 'Hace 1 h 18 min',
    project: 'Torre Alba Norte',
    status: 'En revisión',
  },
  {
    id: 'al-03',
    severity: 'info',
    title: 'Plano estructural R4 disponible',
    body: 'La revisión R4 sustituye R3 en los ejes C y D. Requiere acuse de residencia.',
    segment: 'Toda la obra',
    time: 'Hace 2 h 05 min',
    project: 'Torre Alba Norte',
    status: 'Abierta',
  },
  {
    id: 'al-04',
    severity: 'high',
    title: 'Cuadrilla 7 sin check-in en acceso norte',
    body: 'El acceso norte permanece cerrado por montaje de fachada.',
    segment: 'Cuadrillas y capataces',
    time: 'Hace 3 h 12 min',
    project: 'Torre Alba Norte',
    status: 'Resuelta',
  },
  {
    id: 'al-05',
    severity: 'info',
    title: 'Corte financiero de noviembre cargado',
    body: 'El reporte consolidado está disponible para revisión de gerencia.',
    segment: 'Gerencia central',
    time: 'Ayer, 19:40',
    project: 'Torre Alba Norte',
    status: 'Resuelta',
  },
];

export type Insight = {
  id: string;
  title: string;
  body: string;
  signal: string;
};

export const operationalInsights: Insight[] = [
  {
    id: 'in-01',
    title: 'El desfase se concentra en dos frentes',
    body: 'Suministro de concreto y liberación de planos explican 62% del retraso de la semana.',
    signal: 'Bitácora, 14 entradas',
  },
  {
    id: 'in-02',
    title: 'El curado mueve la ruta crítica',
    body: 'Adelantar 12 h la liberación de cimbra no compromete la resistencia de diseño.',
    signal: 'Programa, revisión 18',
  },
  {
    id: 'in-03',
    title: 'Evidencia incompleta en colado N-04',
    body: 'La bitácora tiene 4 de 9 tomas geolocalizadas. Falta el cierre de turno.',
    signal: 'Drive, evidencia de campo',
  },
];

export type TaskStatus = 'pending' | 'progress' | 'blocked' | 'validated';
export type EvidenceKind = 'photo' | 'audio' | 'geo';

export type FieldTask = {
  id: string;
  title: string;
  detail: string;
  area: string;
  assignee: string;
  due: string;
  evidence: EvidenceKind[];
  status: TaskStatus;
};

export const taskStatusLabel: Record<TaskStatus, string> = {
  pending: 'Pendiente',
  progress: 'En curso',
  blocked: 'Bloqueada',
  validated: 'Validada',
};

export const evidenceLabel: Record<EvidenceKind, string> = {
  photo: 'Foto',
  audio: 'Audio',
  geo: 'Geo',
};

export const fieldTasks: FieldTask[] = [
  {
    id: 'ft-01',
    title: 'Habilitar acero de refuerzo, eje D',
    detail: 'Armado de columnas D-4 a D-8 con acero fy 4200.',
    area: 'Estructura, nivel 5',
    assignee: 'Cuadrilla 4',
    due: '02 dic',
    evidence: ['photo', 'geo'],
    status: 'pending',
  },
  {
    id: 'ft-02',
    title: 'Impermeabilizar azotea sector 2',
    detail: 'Segunda capa y prueba de encharcamiento de 24 h.',
    area: 'Acabados, azotea',
    assignee: 'Cuadrilla 9',
    due: '03 dic',
    evidence: ['photo'],
    status: 'pending',
  },
  {
    id: 'ft-03',
    title: 'Registrar check-in de cuadrilla 7',
    detail: 'Acceso norte cerrado. Reasignar entrada por caseta sur.',
    area: 'Control de acceso',
    assignee: 'Alicia Bermúdez',
    due: 'Hoy',
    evidence: ['geo'],
    status: 'pending',
  },
  {
    id: 'ft-04',
    title: 'Colado de losa N-04, nivel 6',
    detail: 'Bomba en sitio. Falta cierre fotográfico de 5 tomas.',
    area: 'Estructura, nivel 6',
    assignee: 'Cuadrilla 4',
    due: 'Hoy',
    evidence: ['photo', 'audio', 'geo'],
    status: 'progress',
  },
  {
    id: 'ft-05',
    title: 'Montaje de ductos HVAC, nivel 3',
    detail: 'Tramo poniente. Coordinar con fachada para izaje.',
    area: 'Instalaciones, nivel 3',
    assignee: 'Cuadrilla 7',
    due: '04 dic',
    evidence: ['photo'],
    status: 'progress',
  },
  {
    id: 'ft-06',
    title: 'Reparación de muro en eje B',
    detail: 'Resane de 6.4 m² después de revisión de calidad.',
    area: 'Albañilería, nivel 2',
    assignee: 'Cuadrilla 2',
    due: '05 dic',
    evidence: ['photo', 'geo'],
    status: 'progress',
  },
  {
    id: 'ft-07',
    title: 'Fachada poniente: acceso restringido',
    detail: 'El montaje bloquea el paso peatonal. Falta plan de izaje.',
    area: 'Fachada, crujía poniente',
    assignee: 'Héctor Villalobos',
    due: '06 dic',
    evidence: ['photo', 'audio'],
    status: 'blocked',
  },
  {
    id: 'ft-08',
    title: 'Instalación eléctrica: plano R4 pendiente',
    detail: 'No iniciar acometidas hasta recibir acuse de residencia.',
    area: 'Instalaciones, núcleo',
    assignee: 'Cuadrilla 7',
    due: '07 dic',
    evidence: ['audio'],
    status: 'blocked',
  },
  {
    id: 'ft-09',
    title: 'Curado de concreto, eje C',
    detail: 'Curado húmedo de 7 días. Registro cada 8 h.',
    area: 'Estructura, nivel 6',
    assignee: 'Selene Cárdenas',
    due: '02 dic',
    evidence: ['photo', 'geo'],
    status: 'blocked',
  },
  {
    id: 'ft-10',
    title: 'Acero de columnas A1 a A4',
    detail: 'Armado revisado contra plano R3. Liberado por residencia.',
    area: 'Estructura, nivel 5',
    assignee: 'Cuadrilla 4',
    due: '28 nov',
    evidence: ['photo', 'geo'],
    status: 'validated',
  },
  {
    id: 'ft-11',
    title: 'Prueba de presión hidráulica',
    detail: 'Núcleo de servicio, 8.2 kg/cm² sostenidos por 30 min.',
    area: 'Instalaciones, núcleo',
    assignee: 'Cuadrilla 7',
    due: '27 nov',
    evidence: ['photo', 'audio'],
    status: 'validated',
  },
  {
    id: 'ft-12',
    title: 'Vaciado de zapatas Z-12 a Z-16',
    detail: 'Concreto f’c 350. Muestras tomadas por laboratorio externo.',
    area: 'Cimentación, eje Z',
    assignee: 'Cuadrilla 1',
    due: '26 nov',
    evidence: ['photo', 'geo'],
    status: 'validated',
  },
];

export type Folder = {
  id: string;
  name: string;
  detail: string;
  files: string;
  permission: 'Privado' | 'Lectura' | 'Editable';
  updated: string;
};

export const folders: Folder[] = [
  {
    id: 'fd-01',
    name: 'Planos contractuales',
    detail: 'Estructura, arquitectura e instalaciones',
    files: '128 archivos',
    permission: 'Privado',
    updated: 'Hoy, 09:12',
  },
  {
    id: 'fd-02',
    name: 'Evidencia de campo',
    detail: 'Fotografías, audio y ubicación',
    files: '1,486 archivos',
    permission: 'Lectura',
    updated: 'Hoy, 08:47',
  },
  {
    id: 'fd-03',
    name: 'Actas y bitácora',
    detail: 'Cierres diarios y acuses',
    files: '64 archivos',
    permission: 'Editable',
    updated: 'Ayer, 19:26',
  },
  {
    id: 'fd-04',
    name: 'Especificaciones',
    detail: 'Técnicas, calidad y seguridad',
    files: '37 archivos',
    permission: 'Lectura',
    updated: '25 nov, 14:08',
  },
  {
    id: 'fd-05',
    name: 'Reportes ejecutivos',
    detail: 'Cortes semanales y financieros',
    files: '19 archivos',
    permission: 'Privado',
    updated: '24 nov, 17:52',
  },
];

export type DocumentItem = {
  id: string;
  name: string;
  kind: string;
  version: string;
  owner: string;
  permission: 'Privado' | 'Lectura' | 'Editable';
  updated: string;
};

export const documents: DocumentItem[] = [
  {
    id: 'doc-01',
    name: 'Plano estructural R4',
    kind: 'PDF, 18.4 MB',
    version: 'R4',
    owner: 'Proyecto estructural',
    permission: 'Lectura',
    updated: 'Hoy, 09:12',
  },
  {
    id: 'doc-02',
    name: 'Bitácora de obra, 21 nov',
    kind: 'PDF, 3.1 MB',
    version: 'Cierre',
    owner: 'Selene Cárdenas',
    permission: 'Editable',
    updated: 'Ayer, 19:26',
  },
  {
    id: 'doc-03',
    name: 'Evidencia colado N-04',
    kind: 'ZIP, 412 MB',
    version: 'Parcial',
    owner: 'Efraín Nájera',
    permission: 'Privado',
    updated: 'Hoy, 08:47',
  },
  {
    id: 'doc-04',
    name: 'Contrato marco de obra',
    kind: 'PDF, 6.8 MB',
    version: 'Firmado',
    owner: 'Gerencia central',
    permission: 'Privado',
    updated: '12 nov, 11:03',
  },
  {
    id: 'doc-05',
    name: 'Plano hidráulico R2',
    kind: 'PDF, 12.7 MB',
    version: 'R2',
    owner: 'Ingeniería de instalaciones',
    permission: 'Lectura',
    updated: '26 nov, 10:21',
  },
  {
    id: 'doc-06',
    name: 'Acta de entrega parcial',
    kind: 'PDF, 1.9 MB',
    version: 'Borrador',
    owner: 'Héctor Villalobos',
    permission: 'Editable',
    updated: '25 nov, 16:44',
  },
];

export type ActivityItem = {
  id: string;
  actor: string;
  action: string;
  target: string;
  time: string;
};

export const recentActivity: ActivityItem[] = [
  {
    id: 'ac-01',
    actor: 'Selene Cárdenas',
    action: 'agregó 14 fotos a',
    target: 'Evidencia de campo',
    time: 'Hace 38 min',
  },
  {
    id: 'ac-02',
    actor: 'Héctor Villalobos',
    action: 'cambió permisos de',
    target: 'Planos contractuales',
    time: 'Hace 2 h',
  },
  {
    id: 'ac-03',
    actor: 'Efraín Nájera',
    action: 'subió una nota de voz a',
    target: 'Bitácora de obra',
    time: 'Hace 3 h',
  },
  {
    id: 'ac-04',
    actor: 'Alicia Bermúdez',
    action: 'compartió en lectura',
    target: 'Especificaciones',
    time: 'Ayer, 17:12',
  },
];

export type Milestone = {
  id: string;
  name: string;
  window: string;
  progress: number;
  status: 'Completado' | 'En curso' | 'En riesgo' | 'Pendiente';
  float: string;
};

export const milestones: Milestone[] = [
  {
    id: 'ms-01',
    name: 'Cimentación y zapatas',
    window: '12 ago - 06 oct',
    progress: 100,
    status: 'Completado',
    float: '0 d',
  },
  {
    id: 'ms-02',
    name: 'Estructura, niveles 1 a 5',
    window: '07 oct - 22 nov',
    progress: 96,
    status: 'Completado',
    float: '0 d',
  },
  {
    id: 'ms-03',
    name: 'Estructura, nivel 6',
    window: '23 nov - 09 dic',
    progress: 58,
    status: 'En riesgo',
    float: '2 d negativos',
  },
  {
    id: 'ms-04',
    name: 'Instalaciones, núcleo',
    window: '24 nov - 18 dic',
    progress: 41,
    status: 'En curso',
    float: '1 d',
  },
  {
    id: 'ms-05',
    name: 'Fachada poniente',
    window: '28 nov - 22 dic',
    progress: 12,
    status: 'En riesgo',
    float: '3 d negativos',
  },
  {
    id: 'ms-06',
    name: 'Entrega parcial, sector norte',
    window: '05 ene - 22 ene',
    progress: 0,
    status: 'Pendiente',
    float: '5 d',
  },
];

export type CostRow = {
  concept: string;
  unit: string;
  budget: string;
  committed: string;
  variance: string;
  tone: 'positive' | 'negative';
};

export const costRows: CostRow[] = [
  {
    concept: 'Concreto premezclado f’c 350',
    unit: 'm³',
    budget: '$12.40 M',
    committed: '$12.96 M',
    variance: '+4.5%',
    tone: 'negative',
  },
  {
    concept: 'Acero de refuerzo fy 4200',
    unit: 't',
    budget: '$18.70 M',
    committed: '$19.96 M',
    variance: '+6.8%',
    tone: 'negative',
  },
  {
    concept: 'Cimbra metálica',
    unit: 'm²',
    budget: '$4.30 M',
    committed: '$4.12 M',
    variance: '-4.2%',
    tone: 'positive',
  },
  {
    concept: 'Mano de obra, estructura',
    unit: 'sem',
    budget: '$9.80 M',
    committed: '$9.54 M',
    variance: '-2.7%',
    tone: 'positive',
  },
];

export type MaterialRow = {
  material: string;
  projected: string;
  consumed: string;
  variance: string;
  tone: 'positive' | 'negative';
};

export const materialRows: MaterialRow[] = [
  {
    material: 'Acero de refuerzo',
    projected: '742.0 t',
    consumed: '768.4 t',
    variance: '+3.6%',
    tone: 'negative',
  },
  {
    material: 'Concreto f’c 350',
    projected: '4,860 m³',
    consumed: '4,912 m³',
    variance: '+1.1%',
    tone: 'negative',
  },
  {
    material: 'Cimbra metálica',
    projected: '18,400 m²',
    consumed: '17,260 m²',
    variance: '-6.2%',
    tone: 'positive',
  },
  {
    material: 'Malla electrosoldada',
    projected: '9,240 m²',
    consumed: '9,318 m²',
    variance: '+0.8%',
    tone: 'negative',
  },
];

export const curingWindow = {
  title: 'Ventana de fraguado y curado',
  body: 'Colado N-04: fraguado inicial 8 h, curado húmedo 7 días. La cimbra se libera el 18 dic si los cilindros a 7 días alcanzan 70% de f’c.',
  detail: 'Temperatura registrada 19.4 °C. Sin riesgo de agrietamiento térmico.',
};

export type BitacoraEntry = {
  id: string;
  author: string;
  time: string;
  body: string;
  capture: string;
};

export const bitacoraEntries: BitacoraEntry[] = [
  {
    id: 'bt-01',
    author: 'Selene Cárdenas',
    time: 'Hoy, 07:40',
    body: 'Se recibió acero de refuerzo para el eje C. Se rechazaron 3 paquetes por oxidación superficial.',
    capture: 'Foto y nota de voz, 1:12',
  },
  {
    id: 'bt-02',
    author: 'Efraín Nájera',
    time: 'Hoy, 09:15',
    body: 'Cuadrilla 4 inició el colado de losa N-04. La bomba llegó 35 min tarde.',
    capture: '6 fotos y ubicación',
  },
  {
    id: 'bt-03',
    author: 'Alicia Bermúdez',
    time: 'Hoy, 11:05',
    body: 'Se detectó filtración en el muro de contención norte. Se bloquea la excavación contigua.',
    capture: 'Foto y audio, 2:08',
  },
  {
    id: 'bt-04',
    author: 'Héctor Villalobos',
    time: 'Ayer, 18:20',
    body: 'Se autoriza turno extra para liberar cimbra del eje C el viernes.',
    capture: 'Acuse de superintendencia',
  },
];

export type DelayPattern = {
  id: string;
  title: string;
  occurrences: string;
  impact: string;
  detail: string;
  trend: 'up' | 'down' | 'steady';
};

export const delayPatterns: DelayPattern[] = [
  {
    id: 'dp-01',
    title: 'Suministro de concreto',
    occurrences: '3 eventos en 15 días',
    impact: '5.5 d de impacto',
    detail: 'Llegadas fuera de ventana entre 06:00 y 09:00.',
    trend: 'up',
  },
  {
    id: 'dp-02',
    title: 'Liberación de planos',
    occurrences: '2 eventos en 30 días',
    impact: '3.0 d de impacto',
    detail: 'Revisiones R3 y R4 sin acuse de residencia.',
    trend: 'steady',
  },
  {
    id: 'dp-03',
    title: 'Acceso a fachada',
    occurrences: '1 evento en 7 días',
    impact: '2.5 d de impacto',
    detail: 'Cierre del acceso norte por izaje de paneles.',
    trend: 'down',
  },
];

export const assistantSources = [
  'Bitácora, 14 entradas',
  'Reportes de campo, 22 archivos',
  'Programa, revisión 18',
  'Drive, evidencia de campo',
];

export const promptSuggestions = [
  'Resume la bitácora de los últimos 3 días',
  'Explica el desfase de la fachada poniente',
  'Prepara el reporte ejecutivo de noviembre',
];
