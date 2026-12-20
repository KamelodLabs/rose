import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const navigation = vi.hoisted(() => ({ pathname: '/programa' }));

vi.mock('next/navigation', () => ({
  usePathname: () => navigation.pathname,
}));

import { DospNotch, getBriefing } from '..';
import { LANDING_MS, THINKING_MS } from '../hooks/use-agent-conversation';
import { PLACE_KEY } from '../hooks/use-notch-drag';
import {
  clampPlace,
  cssTimeMs,
  dragPlace,
  moduleName,
  notchSuggestions,
  parsePlace,
  STACK_AT,
  stackOffsets,
} from '../lib/notch';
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

describe('the notch along the edge', () => {
  it('follows the drag as a share of its way and waits at either end', () => {
    expect(dragPlace(0.5, 100, 400)).toBe(0.75);
    expect(dragPlace(0.5, -100, 400)).toBe(0.25);
    expect(dragPlace(0.9, 300, 400)).toBe(1);
    expect(dragPlace(0.1, -300, 400)).toBe(0);
    // No way to travel, as on a screen too short: it stays.
    expect(dragPlace(0.3, 50, 0)).toBe(0.3);
    expect(clampPlace(1.4)).toBe(1);
    expect(clampPlace(-0.2)).toBe(0);
  });

  it('reads the fold time as the browser gives it, minified or not', () => {
    expect(cssTimeMs('500ms')).toBe(500);
    // What Chrome returns for `--notch-fold-time` from the minified stylesheet.
    expect(cssTimeMs('.5s')).toBe(500);
    expect(cssTimeMs(' 0.95s ')).toBeCloseTo(950);
    expect(cssTimeMs('')).toBeNull();
    expect(cssTimeMs('500')).toBeNull();
    expect(cssTimeMs('rápido')).toBeNull();
  });

  it('reads back only a share from 0 to 1', () => {
    expect(parsePlace('0.25')).toBe(0.25);
    expect(parsePlace('0')).toBe(0);
    expect(parsePlace('1')).toBe(1);
    expect(parsePlace(null)).toBeNull();
    expect(parsePlace('')).toBeNull();
    expect(parsePlace('1.5')).toBeNull();
    expect(parsePlace('-0.1')).toBeNull();
    expect(parsePlace('arriba')).toBeNull();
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
    window.localStorage.clear();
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

    const chip = within(chips).getAllByRole('button')[0]!;
    chip.focus();
    fireEvent.click(chip);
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

  /** The shut notch, its tab and its place along the edge, on a way 400px long. */
  function renderNotch() {
    const view = render(<DospNotch replies={replies} />);
    const notch = view.container.querySelector<HTMLElement>('.dosp-notch')!;
    const track = notch.querySelector<HTMLElement>('.dosp-notch__track')!;
    vi.spyOn(track, 'getBoundingClientRect').mockReturnValue({
      top: 140,
      height: 400,
    } as DOMRect);
    const tab = screen.getByRole('button', { name: 'Abrir el chat con Dosp' });
    const place = () => notch.style.getPropertyValue('--notch-at');
    return { ...view, notch, tab, place };
  }

  function drag(tab: HTMLElement, fromY: number, toY: number) {
    fireEvent.pointerDown(tab, { pointerId: 1, button: 0, clientY: fromY });
    fireEvent.pointerMove(tab, { pointerId: 1, clientY: toY });
    fireEvent.pointerUp(tab, { pointerId: 1, clientY: toY });
  }

  it('slides along the edge when dragged and stays where it is let go, shut', () => {
    const { notch, tab, place } = renderNotch();
    expect(place()).toBe('');

    // A press that barely moves is still a click to come.
    fireEvent.pointerDown(tab, { pointerId: 1, button: 0, clientY: 300 });
    fireEvent.pointerMove(tab, { pointerId: 1, clientY: 302 });
    expect(place()).toBe('');
    expect(notch.hasAttribute('data-dragging')).toBe(false);

    // Past it, the notch follows the pointer at once: 100px down a 400px way.
    fireEvent.pointerMove(tab, { pointerId: 1, clientY: 400 });
    expect(place()).toBe('0.75');
    expect(notch.hasAttribute('data-dragging')).toBe(true);
    fireEvent.pointerUp(tab, { pointerId: 1, clientY: 400 });
    expect(notch.hasAttribute('data-dragging')).toBe(false);
    expect(window.localStorage.getItem(PLACE_KEY)).toBe('0.75');

    // The click that ends the drag does not open the window; the next one does.
    fireEvent.click(tab);
    expect(notch.hasAttribute('data-open')).toBe(false);
    fireEvent.click(tab);
    expect(notch.hasAttribute('data-open')).toBe(true);
  });

  it('comes back where it was left, on the next page or visit', () => {
    window.localStorage.setItem(PLACE_KEY, '0.2');
    const { place, unmount } = renderNotch();
    expect(place()).toBe('0.2');
    unmount();

    window.localStorage.setItem(PLACE_KEY, '7');
    expect(renderNotch().place()).toBe('');
  });

  it('moves with the arrow keys, which never open it', () => {
    const { notch, tab, place } = renderNotch();
    fireEvent.keyDown(tab, { key: 'ArrowUp' });
    expect(Number(place())).toBeCloseTo(0.4);
    fireEvent.keyDown(tab, { key: 'ArrowDown' });
    fireEvent.keyDown(tab, { key: 'ArrowDown' });
    expect(Number(place())).toBeCloseTo(0.6);
    expect(Number(window.localStorage.getItem(PLACE_KEY))).toBeCloseTo(0.6);
    expect(notch.hasAttribute('data-open')).toBe(false);
    for (let press = 0; press < 8; press += 1) fireEvent.keyDown(tab, { key: 'ArrowDown' });
    expect(place()).toBe('1');
  });

  it('lets the window fold back into the notch before any drag starts', () => {
    vi.useFakeTimers();
    const { notch, tab, place } = renderNotch();
    fireEvent.click(tab);
    fireEvent.keyDown(screen.getByRole('dialog', { name: /Dosp/ }), { key: 'Escape' });
    expect(notch.hasAttribute('data-open')).toBe(false);

    // Grabbed while the black still folds, it does not move, so the fold plays out whole.
    drag(tab, 300, 400);
    expect(place()).toBe('');
    expect(notch.hasAttribute('data-dragging')).toBe(false);

    act(() => vi.advanceTimersByTime(500));
    drag(tab, 300, 200);
    expect(place()).toBe('0.25');
  });
});
