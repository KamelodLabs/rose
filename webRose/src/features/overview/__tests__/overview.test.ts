import { describe, expect, it } from 'vitest';
import { describeGap } from '../model/overview';

describe('describeGap', () => {
  it('reads a negative deviation as physical progress lagging', () => {
    expect(describeGap(-3.5)).toBe('El avance físico cede 3.5 puntos frente al financiero.');
  });

  it('reads a positive deviation as physical progress ahead', () => {
    expect(describeGap(2.5)).toBe('El avance físico supera al financiero por 2.5 puntos.');
  });

  it('reads zero as aligned', () => {
    expect(describeGap(0)).toBe('El avance físico y el financiero están alineados.');
  });
});
