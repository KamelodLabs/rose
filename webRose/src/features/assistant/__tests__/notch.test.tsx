import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const navigation = vi.hoisted(() => ({ pathname: '/programa' }));

vi.mock('next/navigation', () => ({
  usePathname: () => navigation.pathname,
}));

import { DospNotch, getBriefing } from '..';
import { LANDING_MS, THINKING_MS } from '../hooks/use-agent-conversation';
import { moduleName, notchSuggestions, STACK_AT, stackOffsets } from '../lib/notch';
import type { AgentReply } from '../model/conversation';

/** A reply's paragraph; its words are split into spans so they can flow in one by one. */
function reply(text: string) {
  return screen.queryByText(
    (_, element) => element?.tagName === 'P' && element.textContent === text,
  );
}

const labels = (replies: AgentReply[]) => replies.map((answer) => answer.label);

describe('stackOffsets', () => {
  it('stacks the name down the middle of the shut notch, the orb with room round it', () => {
    const slots = [
      { left: 20, top: 100, width: 11, height: 16 },
      { left: 32, top: 101.5, width: 13, height: 13 },
      { left: 46, top: 100, width: 8.5, height: 16 },
      { left: 55, top: 100, width: 9.5, height: 16 },
    ];
    const notch = { left: 360, top: 394, width: 40, height: 112 };

    stackOffsets(slots, notch).forEach((offset, index) => {
      const slot = slots[index]!;
      expect(slot.left + slot.width / 2 + offset.x).toBe(380);
      expect(slot.top + slot.height / 2 + offset.y).toBe(450 + STACK_AT[index]!);
    });
    // Top to bottom, with more room on either side of the orb than between the letters below it.
    const [d, orb, s, p] = STACK_AT as [number, number, number, number];
    expect(orb - d).toBeGreaterThan(p - s);
    expect(s - orb).toBeGreaterThan(p - s);
  });
});

describe('notch suggestions', () => {
  it('offers the questions about the page in view first, without those already asked', async () => {
    const { agentReplies } = await getBriefing();

    expect(labels(notchSuggestions(agentReplies, '/campo', new Set()))).toEqual([
      'Colado N-04',
      'Fachada poniente',
      'Bitácora de 3 días',
    ]);
    expect(labels(notchSuggestions(agentReplies, '/programa', new Set()))[0]).toBe(
      'Fachada poniente',
    );
    const asked = new Set([agentReplies[0]!.prompt]);
    expect(labels(notchSuggestions(agentReplies, '/campo', asked))).not.toContain('Colado N-04');
  });

  it('names the module in view as the navigation does, and none on the home', () => {
    expect(moduleName('/programa')).toBe('Programa');
    expect(moduleName('/campo/registro')).toBe('Campo');
    expect(moduleName('/evidencia')).toBe('Evidencia');
    expect(moduleName('/')).toBeUndefined();
  });
});

describe('DospNotch', () => {
  let replies: AgentReply[];

  beforeEach(async () => {
    navigation.pathname = '/programa';
    replies = (await getBriefing()).agentReplies;
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('steps aside on the home, which is the conversation itself', () => {
    navigation.pathname = '/';
    const { container } = render(<DospNotch replies={replies} />);
    expect(container.innerHTML).toBe('');
  });

  it('spells Dosp at rest and unfolds into a chat window about the page in view', () => {
    const { container } = render(<DospNotch replies={replies} />);
    const notch = container.querySelector('.dosp-notch')!;
    const tab = screen.getByRole('button', { name: 'Abrir el chat con Dosp' });

    // D, the orb standing for the o, s, p. The o is Dosp itself, still like an icon, facing the user.
    const name = notch.querySelector('.dosp-notch__name')!;
    expect(name.textContent).toBe('Dsp');
    const dosp = name.querySelector<HTMLElement>('.agent-orb')!;
    expect(dosp.hasAttribute('data-still')).toBe(true);
    expect(dosp.dataset.state).toBe('listening');
    expect(tab.getAttribute('aria-expanded')).toBe('false');
    expect(screen.getByRole('dialog', { hidden: true }).hasAttribute('inert')).toBe(true);

    fireEvent.click(tab);

    expect(notch.hasAttribute('data-open')).toBe(true);
    expect(tab.getAttribute('aria-expanded')).toBe('true');
    const dialog = screen.getByRole('dialog', { name: /Dosp/ });
    expect(dialog.hasAttribute('inert')).toBe(false);
    expect(within(dialog).getByText('Programa')).toBeDefined();
    expect(within(dialog).getByText('Pregúntame sin salir de Programa.')).toBeDefined();
    const chips = within(dialog).getByRole('group', { name: 'Consultas sugeridas' });
    expect(within(chips).getAllByRole('button')[0]?.textContent).toBe('Fachada poniente');
    // The field takes the focus as the window opens.
    expect(document.activeElement).toBe(within(dialog).getByLabelText('Pregunta para Dosp'));

    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(notch.hasAttribute('data-open')).toBe(false);
    expect(tab.getAttribute('aria-expanded')).toBe('false');
  });

  it('answers in the window and keeps the conversation from page to page', () => {
    vi.useFakeTimers();
    const { container, rerender } = render(<DospNotch replies={replies} />);
    fireEvent.click(screen.getByRole('button', { name: 'Abrir el chat con Dosp' }));
    const send = screen.getByRole('button', { name: 'Enviar pregunta' });
    expect(send.hasAttribute('disabled')).toBe(true);

    fireEvent.change(screen.getByLabelText('Pregunta para Dosp'), {
      target: { value: '¿Qué pasa con la fachada?' },
    });
    fireEvent.click(send);

    expect(screen.getByText('¿Qué pasa con la fachada?')).toBeDefined();
    expect(screen.getByRole('status').textContent).toContain('Dosp está pensando');
    // The o of the name takes the pose of the work.
    expect(
      container.querySelector<HTMLElement>('.dosp-notch__name .agent-orb')?.dataset.state,
    ).toBe('thinking');
    act(() => vi.advanceTimersByTime(THINKING_MS + LANDING_MS));
    const fachada = replies.find((answer) => answer.label === 'Fachada poniente')!;
    expect(reply(fachada.text)).not.toBeNull();

    // On the home the notch steps aside; back on a module it is shut, with the conversation kept.
    navigation.pathname = '/';
    rerender(<DospNotch replies={replies} />);
    expect(container.querySelector('.dosp-notch')).toBeNull();
    navigation.pathname = '/campo';
    rerender(<DospNotch replies={replies} />);
    expect(container.querySelector('.dosp-notch')?.hasAttribute('data-open')).toBe(false);
    expect(reply(fachada.text)).not.toBeNull();
  });
});
