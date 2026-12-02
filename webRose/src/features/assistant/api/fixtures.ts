import type { Briefing } from '../model/briefing';
import type { AgentReply } from '../model/conversation';

const agentReplies: AgentReply[] = [
  {
    prompt: 'Explica qué falta en el colado N-04',
    label: 'Colado N-04',
    icon: 'pour',
    keywords: ['n-04', 'n04', 'colado', 'evidencia'],
    text: 'Al colado de losa N-04, nivel 6, le faltan 5 de las 9 tomas geolocalizadas y el cierre de turno; sin eso no se cierra su bitácora. La bomba llegó 35 min tarde, pero la cimbra se libera el 18 dic si los cilindros a 7 días alcanzan 70% de f’c.',
    link: { href: '/campo', label: 'Abrir registro de campo' },
  },
  {
    prompt: 'Explica el desfase de la fachada poniente',
    label: 'Fachada poniente',
    icon: 'facade',
    keywords: ['fachada', 'poniente', 'desfase'],
    text: 'La fachada poniente acumula 2.5 días por el cierre del acceso norte durante el izaje de paneles. El montaje sigue en riesgo hasta liberar el acceso; vence el 06 dic y depende de Héctor Villalobos.',
    link: { href: '/programa', label: 'Abrir programa' },
  },
  {
    prompt: 'Resume la bitácora de los últimos 3 días',
    label: 'Bitácora de 3 días',
    icon: 'logbook',
    keywords: ['bitacora', 'resume', 'resumen'],
    text: 'En tres días hay 14 entradas. Lo relevante: se rechazaron 3 paquetes de acero por oxidación en el eje C, la bomba del colado N-04 llegó 35 min tarde y se detectó una filtración en el muro de contención norte que bloquea la excavación contigua. Superintendencia autorizó turno extra para liberar cimbra el viernes.',
    link: { href: '/asistente', label: 'Ver entradas de bitácora' },
    steps: ['reading'],
  },
  {
    prompt: 'Prepara el reporte ejecutivo de noviembre',
    label: 'Reporte ejecutivo',
    icon: 'report',
    keywords: ['reporte', 'ejecutivo', 'noviembre'],
    text: 'El borrador quedaría así: avance físico 63.7%, 3.5 pp debajo del financiero; riesgo principal en el colado N-04 por evidencia incompleta; decisión pendiente sobre el acero del eje D, 6.8% arriba del presupuesto. En esta demo no se genera el archivo.',
    link: { href: '/asistente', label: 'Ver borrador ejecutivo' },
    steps: ['reading', 'building'],
  },
];

export const briefingFixture: Briefing = {
  intro: 'Revisé el corte de las 09:42: hay **2 hitos en riesgo**.',
  insights: [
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
  ],
  logEntries: [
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
  ],
  delayPatterns: [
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
  ],
  sources: [
    'Bitácora, 14 entradas',
    'Reportes de campo, 22 archivos',
    'Programa, revisión 18',
    'Drive, evidencia de campo',
  ],
  promptSuggestions: agentReplies.map((reply) => reply.prompt),
  agentReplies,
};
