import type { StatTone } from '@/shared/ui/stat';

export type Kpi = {
  label: string;
  value: string;
  detail: string;
  tone: StatTone;
};

/** The project fields the overview reads; any project record with these fields fits. */
export type OverviewProject = {
  name: string;
  location: string;
  physical: number;
  financial: number;
  deviation: number;
};

/** Plain-language reading of the gap between physical and financial progress. */
export function describeGap(deviation: number): string {
  const points = Math.abs(deviation).toFixed(1);
  if (deviation < 0) return `El avance físico cede ${points} puntos frente al financiero.`;
  if (deviation > 0) return `El avance físico supera al financiero por ${points} puntos.`;
  return 'El avance físico y el financiero están alineados.';
}
