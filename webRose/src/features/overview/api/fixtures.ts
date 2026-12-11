import type { Kpi } from '../model/overview';

export const kpisFixture: Kpi[] = [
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
