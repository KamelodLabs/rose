import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AgentChat, getBriefing } from '..';
import { AgentMessage } from '../components/chat-messages';
import { FlatSign, pressOf, sagAt } from '../components/flat-sign';
import { StateSign } from '../components/state-sign';
import { LANDING_MS, SPEAKING_MS, STEP_MS, THINKING_MS } from '../hooks/use-agent-conversation';
import { fallbackReply, findReply } from '../model/conversation';

/** A reply's paragraph; its words are split into spans so they can flow in one by one. */
function reply(text: string) {
  return screen.queryByText(
    (_, element) => element?.tagName === 'P' && element.textContent === text,
  );
}

/** What a state sign spells round its ring: the faces only, not the plates behind them. */
function spelled(container: Element | null) {
  return [...(container?.querySelectorAll('.state-sign__face') ?? [])]
    .map((face) => face.textContent)
    .join('');
}

/** What each row of a flat sign says, top to bottom. */
function rows(sign: Element | null | undefined) {
  return [...(sign?.querySelectorAll('.flat-sign__row') ?? [])].map((row) => row.textContent);
}

describe('findReply', () => {
  it('answers a prepared prompt and routes free questions by keyword', async () => {
    const { agentReplies } = await getBriefing();
    const [colado, fachada] = agentReplies;

    expect(findReply(colado!.prompt, agentReplies).text).toBe(colado!.text);
    expect(findReply('¿Qué pasó con la FACHADA?', agentReplies).text).toBe(fachada!.text);
    expect(findReply('¿Cómo va el colado N-04?', agentReplies).text).toBe(colado!.text);
  });

  it('knows the steps an answer takes before Dosp gives it', async () => {
    const { agentReplies } = await getBriefing();
    const byLabel = (label: string) => agentReplies.find((reply) => reply.label === label)!.prompt;

    expect(findReply(byLabel('Bitácora de 3 días'), agentReplies).steps).toEqual(['reading']);
    expect(findReply(byLabel('Reporte ejecutivo'), agentReplies).steps).toEqual([
      'reading',
      'building',
    ]);
    expect(findReply(byLabel('Colado N-04'), agentReplies).steps).toBeUndefined();
  });

  it('is honest about the demo when nothing matches', async () => {
    const { agentReplies } = await getBriefing();
    expect(findReply('¿Cuánto cuesta el terreno?', agentReplies)).toEqual(fallbackReply);
  });
});

describe('AgentChat', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('thinks on a stage in the conversation, lands and answers', async () => {
    vi.useRealTimers();
    const briefing = await getBriefing();
    vi.useFakeTimers();
    render(<AgentChat greeting="Hola" intro={briefing.intro} replies={briefing.agentReplies} />);
    const [first, second] = briefing.agentReplies;
    const stage = () => screen.queryByRole('status');

    fireEvent.click(screen.getByRole('button', { name: first!.label }));
    // The short chip asks the full prompt.
    expect(screen.getByText(first!.prompt)).toBeDefined();
    // Dosp thinks where the answer will appear, inside its sign; the orb at the top rests.
    expect(stage()?.textContent).toContain('Dosp está pensando');
    expect(spelled(stage())).toBe('THINKING•'.repeat(3));
    expect(screen.getByRole('img', { name: /Asistente de obra/ }).dataset.state).toBe('idle');
    expect(screen.queryByRole('button', { name: second!.label })).toBeNull();

    act(() => vi.advanceTimersByTime(THINKING_MS));
    // The answer is ready: the sign falls away while the orb hops to its seat; nothing is built.
    expect(stage()?.hasAttribute('data-landing')).toBe(true);
    expect(stage()?.querySelectorAll('.state-sign')).toHaveLength(1);
    expect(stage()?.querySelector('.state-sign')?.hasAttribute('data-leaving')).toBe(true);
    expect(reply(first!.text)).toBeNull();

    act(() => vi.advanceTimersByTime(LANDING_MS));
    expect(stage()).toBeNull();
    const avatar = () => reply(first!.text)?.closest('article')?.querySelector('.agent-orb');
    expect(avatar()?.getAttribute('data-state')).toBe('speaking');
    expect(screen.queryByRole('button', { name: first!.label })).toBeNull();
    expect(screen.getByRole('button', { name: second!.label })).toBeDefined();

    act(() => vi.advanceTimersByTime(SPEAKING_MS));
    expect(avatar()?.getAttribute('data-state')).toBe('idle');
  });

  it('reads and builds before it answers, a sign for each step', async () => {
    vi.useRealTimers();
    const briefing = await getBriefing();
    vi.useFakeTimers();
    render(<AgentChat greeting="Hola" intro={briefing.intro} replies={briefing.agentReplies} />);
    const report = briefing.agentReplies.find(
      (candidate) => candidate.label === 'Reporte ejecutivo',
    )!;
    const stage = () => screen.queryByRole('status');
    const stageOrb = () => stage()?.querySelector('.dosp-stage__orb');
    // The signs round the orb; reading's is flat, on the wall behind the orb, and the magnifier's
    // glass holds a copy of it.
    const wall = () => stage()?.querySelector(':scope > .flat-sign');
    const signs = () =>
      [...(stage()?.querySelectorAll('.dosp-stage__scene > .state-sign') ?? [])].map((sign) => [
        spelled(sign).slice(0, 8),
        sign.hasAttribute('data-leaving'),
      ]);

    fireEvent.click(screen.getByRole('button', { name: report.label }));
    expect(stageOrb()?.getAttribute('data-state')).toBe('thinking');

    act(() => vi.advanceTimersByTime(THINKING_MS));
    // THINKING falls away, READING comes in flat behind the orb and the magnifier comes out.
    expect(stage()?.textContent).toContain('Dosp está leyendo los archivos');
    expect(stageOrb()?.getAttribute('data-state')).toBe('reading');
    expect(signs()).toEqual([['THINKING', true]]);
    expect(rows(wall())).toEqual(['READING', 'READING', 'READING']);
    expect(wall()?.hasAttribute('data-leaving')).toBe(false);
    // The flat sign is drawn before the scene, so the orb stands in front of it.
    expect(wall()?.nextElementSibling?.classList.contains('dosp-stage__scene')).toBe(true);
    // The magnifier reads the sign: its glass holds a copy of it, in step with it.
    const lens = () => stage()?.querySelector('.dosp-lens');
    expect(lens()?.hasAttribute('data-leaving')).toBe(false);
    expect(rows(lens()?.querySelector('.dosp-lens__view .flat-sign'))).toEqual(rows(wall()));

    act(() => vi.advanceTimersByTime(STEP_MS.reading));
    // Then READING gives way to BUILDING and the tools come out of the orb.
    expect(stage()?.textContent).toContain('Dosp está construyendo');
    expect(stageOrb()?.getAttribute('data-state')).toBe('building');
    expect(signs()).toEqual([
      ['THINKING', true],
      ['BUILDING', false],
    ]);
    expect(wall()?.hasAttribute('data-leaving')).toBe(true);
    expect(lens()?.hasAttribute('data-leaving')).toBe(true);
    expect(reply(report.text)).toBeNull();

    act(() => vi.advanceTimersByTime(STEP_MS.building));
    expect(stage()?.hasAttribute('data-landing')).toBe(true);
    expect(signs()).toEqual([
      ['THINKING', true],
      ['BUILDING', true],
    ]);

    act(() => vi.advanceTimersByTime(LANDING_MS));
    expect(stage()).toBeNull();
    expect(reply(report.text)).not.toBeNull();
  });

  it('marks the figures of the opening reading', () => {
    render(<AgentChat greeting="Hola" intro="Vamos en **63.7%** de avance" replies={[]} />);

    expect(screen.getByText('63.7%').tagName).toBe('STRONG');
    expect(screen.queryByText(/\*\*/)).toBeNull();
  });

  it('listens while typing, sends with Enter and holds the next question while busy', async () => {
    vi.useRealTimers();
    const briefing = await getBriefing();
    vi.useFakeTimers();
    render(<AgentChat greeting="Hola" intro="Intro" replies={briefing.agentReplies} />);
    const field = screen.getByRole('textbox', { name: 'Pregunta al asistente' });

    fireEvent.change(field, { target: { value: '¿Cuánto cuesta el terreno?' } });
    expect(screen.getByRole('img', { name: /escuchando/ })).toBeDefined();

    fireEvent.keyDown(field, { key: 'Enter' });
    expect(screen.getByText('¿Cuánto cuesta el terreno?')).toBeDefined();

    fireEvent.change(field, { target: { value: '¿Y la fachada?' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(screen.queryByText('¿Y la fachada?', { selector: 'article p' })).toBeNull();
    expect((field as HTMLTextAreaElement).value).toBe('¿Y la fachada?');

    act(() => vi.advanceTimersByTime(THINKING_MS + LANDING_MS));
    expect(reply(fallbackReply.text)).not.toBeNull();
  });
});

describe('AgentMessage', () => {
  it('flows its words in reading order, keeps the figures bold and follows with the link', () => {
    const { container } = render(
      <AgentMessage
        text="Vamos en **63.7%** de avance"
        link={{ href: '/resumen', label: 'Ver resumen' }}
      />,
    );
    const words = [...container.querySelectorAll<HTMLElement>('.flow-word')];

    expect(words.map((word) => word.textContent)).toEqual([
      'Vamos',
      'en',
      '63.7%',
      'de',
      'avance',
      'Ver resumen',
    ]);
    expect(words.map((word) => word.style.getPropertyValue('--w'))).toEqual([
      '0',
      '1',
      '2',
      '3',
      '4',
      '9',
    ]);
    expect(screen.getByText('63.7%').closest('strong')).not.toBeNull();
    expect(reply('Vamos en 63.7% de avance')).not.toBeNull();
  });
});

describe('StateSign', () => {
  it('rings the word in solid letters, out of the accessibility tree, and drops them on leaving', () => {
    const { container, rerender } = render(<StateSign word="THINKING" />);
    const sign = container.querySelector<HTMLElement>('.state-sign');
    const slots = [...(sign?.querySelectorAll('.state-sign__slot') ?? [])];

    expect(sign?.getAttribute('aria-hidden')).toBe('true');
    expect(spelled(sign)).toBe('THINKING•'.repeat(3));
    // Every letter takes an equal share of the ring.
    expect(sign?.style.getPropertyValue('--n')).toBe(String(slots.length));
    const depth = slots[0]!.querySelectorAll('.state-sign__plate').length;
    expect(depth).toBeGreaterThan(1);
    expect(
      slots.every((slot) => slot.querySelectorAll('.state-sign__plate').length === depth),
    ).toBe(true);
    expect(sign?.hasAttribute('data-leaving')).toBe(false);

    rerender(<StateSign word="THINKING" leaving />);
    expect(sign?.hasAttribute('data-leaving')).toBe(true);
  });
});

describe('FlatSign', () => {
  it('stacks the word in steel between two outlines, out of the accessibility tree', () => {
    const { container, rerender } = render(<FlatSign word="READING" rest={48} />);
    const sign = container.querySelector<HTMLElement>('.flat-sign');

    expect(sign?.getAttribute('aria-hidden')).toBe('true');
    expect(rows(sign)).toEqual(['READING', 'READING', 'READING']);
    expect(
      [...(sign?.querySelectorAll('.flat-sign__row') ?? [])].map((row) =>
        row.getAttribute('data-row'),
      ),
    ).toEqual(['echo', 'solid', 'echo']);
    // Until the stage says where the ball is, the sign takes it at rest.
    expect(sign?.style.getPropertyValue('--orb-rest')).toBe('48');
    expect(sign?.hasAttribute('data-leaving')).toBe(false);

    rerender(<FlatSign word="READING" rest={48} leaving />);
    expect(sign?.hasAttribute('data-leaving')).toBe(true);
  });

  it('bends round the ball: deepest under it on the steel row, leaning into the dip', () => {
    const { container } = render(<FlatSign word="READING" rest={48} />);
    const share = (row: number, name: '--bell' | '--lean') =>
      [...container.querySelectorAll('.flat-sign__row')[row]!.children].map((letter) =>
        Number((letter as HTMLElement).style.getPropertyValue(name)),
      );
    const steel = share(1, '--bell');

    // The D in the middle takes the whole press, and the row is symmetric about it.
    expect(steel[3]).toBe(1);
    expect(steel[0]).toBeCloseTo(steel[6]!);
    expect(steel[0]).toBeLessThan(steel[2]!);
    // The outline above takes less of it, and the one below nearly all, so the rows never meet.
    expect(share(0, '--bell')[3]).toBeLessThan(0.5);
    expect(share(2, '--bell')[3]).toBeGreaterThan(0.9);
    // Letters lean down into the dip: clockwise (positive) on the left, anticlockwise on the right.
    const lean = share(1, '--lean');
    expect(lean[1]).toBeGreaterThan(0);
    expect(lean[5]).toBeCloseTo(-lean[1]!);
    expect(lean[3]).toBe(0);
  });

  it('is pressed by as much as the ball reaches past its resting top, never pulled up', () => {
    const resting = pressOf(48);

    expect(resting).toBeGreaterThan(20);
    expect(pressOf(58)).toBeCloseTo(resting + 10);
    expect(pressOf(-40)).toBe(0);
    expect(sagAt(0, 1).bell).toBe(1);
  });
});
