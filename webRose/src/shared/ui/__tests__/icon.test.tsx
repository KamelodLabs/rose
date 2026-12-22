import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { glyphs } from '../glyphs';
import { Icon } from '../icon';

describe('Icon', () => {
  it('draws its glyph inline and stays out of the accessibility tree by default', () => {
    const { container } = render(<Icon name="bell" size={16} />);
    const svg = container.querySelector('svg');

    expect(svg?.getAttribute('aria-hidden')).toBe('true');
    expect(svg?.getAttribute('width')).toBe('16');
    expect(svg?.getAttribute('stroke')).toBe('currentColor');
    expect(svg?.querySelector('[data-m="swing"]')).not.toBeNull();
  });

  it('is a named image with a label and can play its motion on mount', () => {
    render(<Icon name="summary" label="Resumen" play />);
    const svg = screen.getByRole('img', { name: 'Resumen' });

    expect(svg.hasAttribute('data-play')).toBe(true);
  });

  it('gives every glyph a drawing', () => {
    for (const name of Object.keys(glyphs) as (keyof typeof glyphs)[]) {
      const { container, unmount } = render(<Icon name={name} />);
      expect(container.querySelector('svg')?.childElementCount).toBeGreaterThan(0);
      unmount();
    }
  });
});
