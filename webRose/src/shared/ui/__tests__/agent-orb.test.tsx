import { render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it } from 'vitest';
import { AgentOrb, type OrbHandle } from '../agent-orb';

describe('AgentOrb', () => {
  it('is an accessible image that exposes its state', () => {
    render(<AgentOrb state="speaking" label="Asistente, respondiendo" />);
    const orb = screen.getByRole('img', { name: 'Asistente, respondiendo' });

    expect(orb.getAttribute('data-state')).toBe('speaking');
    expect(orb.hasAttribute('data-still')).toBe(false);
    expect(orb.querySelector('canvas')).not.toBeNull();
  });

  it('is a still, decorative avatar at small sizes', () => {
    const { container } = render(<AgentOrb size={28} label="" />);
    const orb = container.querySelector('.agent-orb');

    expect(screen.queryByRole('img')).toBeNull();
    expect(orb?.getAttribute('aria-hidden')).toBe('true');
    expect(orb?.hasAttribute('data-still')).toBe(true);
  });

  it('falls back to a plain disc without WebGL', () => {
    const { container } = render(<AgentOrb label="Asistente de obra" />);

    expect(container.querySelector('canvas')?.dataset.render).toBe('fallback');
  });

  it('takes what the page tells it through its ref, and ignores it without WebGL', () => {
    const orb = createRef<OrbHandle>();
    render(<AgentOrb ref={orb} halo={2} label="Asistente de obra" />);

    expect(orb.current).not.toBeNull();
    expect(() => {
      orb.current?.hear();
      orb.current?.nod();
    }).not.toThrow();
  });
});
