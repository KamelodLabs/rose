import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AgentChat } from '..';
import type { Recognition } from '@/shared/ui/use-dictation';

type Heard = { transcript: string }[] & { isFinal?: boolean };

/** A stand-in for the browser's speech recognition that the test speaks through. */
class FakeRecognition implements Recognition {
  static last: FakeRecognition | null = null;
  lang = '';
  continuous = false;
  interimResults = false;
  onresult: Recognition['onresult'] = null;
  onerror: Recognition['onerror'] = null;
  onend: Recognition['onend'] = null;
  started = false;
  stopped = false;
  aborted = false;

  constructor() {
    FakeRecognition.last = this;
  }

  start() {
    this.started = true;
  }

  stop() {
    this.stopped = true;
  }

  abort() {
    this.aborted = true;
  }

  /** Says the words so far, the last of them still interim. */
  hear(...words: string[]) {
    const results = words.map((word) => [{ transcript: word }] as Heard);
    act(() => this.onresult?.({ results: results as unknown as SpeechRecognitionResultList }));
  }
}

function renderChat() {
  return render(<AgentChat greeting="Hola" intro="Intro" replies={[]} />);
}

function field() {
  return screen.getByRole('textbox', { name: 'Pregunta al asistente' }) as HTMLTextAreaElement;
}

function composer() {
  return field().closest('form')!;
}

function tools() {
  return within(composer())
    .getAllByRole('button')
    .map((button) => button.getAttribute('aria-label'));
}

afterEach(() => {
  vi.unstubAllGlobals();
  FakeRecognition.last = null;
});

describe('Composer', () => {
  it('holds the question over its tools: attach, then send, the only filled control', () => {
    renderChat();

    expect(field().getAttribute('placeholder')).toBe('Pregunta sobre la obra…');
    // Without speech recognition in the browser there is no dictation to offer.
    expect(tools()).toEqual(['Adjuntar archivos', 'Enviar pregunta']);
    const send = screen.getByRole('button', { name: 'Enviar pregunta' });
    expect(send.hasAttribute('disabled')).toBe(true);
    expect(send.className).toContain('bg-agent');
    // The grain inside it is decoration.
    expect(composer().querySelector('canvas.composer-grain')?.getAttribute('aria-hidden')).toBe(
      'true',
    );
  });

  it('writes in the field from a press anywhere on the box that is not a control', () => {
    renderChat();

    fireEvent.mouseDown(composer());
    expect(document.activeElement).toBe(field());
  });

  it('attaches files once each, takes them off, and sends them with the question', () => {
    const { container } = renderChat();
    const picker = container.querySelector<HTMLInputElement>('input[type="file"]')!;
    const photo = new File(['x'], 'losa-n4.jpg', { type: 'image/jpeg' });
    const log = new File(['x'], 'bitacora.pdf', { type: 'application/pdf' });

    fireEvent.change(picker, { target: { files: [photo, log] } });
    fireEvent.change(picker, { target: { files: [photo] } });
    const attached = within(composer()).getByRole('list', { name: 'Archivos adjuntos' });
    expect(
      within(attached)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['losa-n4.jpg', 'bitacora.pdf']);

    fireEvent.click(screen.getByRole('button', { name: 'Quitar bitacora.pdf' }));
    expect(within(attached).getAllByRole('listitem')).toHaveLength(1);
    expect(document.activeElement).toBe(field());

    fireEvent.change(field(), { target: { value: '¿Qué ves en la losa?' } });
    fireEvent.keyDown(field(), { key: 'Enter' });
    const question = screen.getByText('¿Qué ves en la losa?', { selector: 'article p' });
    const sent = within(question.closest('article')!).getByRole('list', {
      name: 'Archivos adjuntos',
    });
    expect(sent.textContent).toBe('losa-n4.jpg');
    expect(within(composer()).queryByRole('list')).toBeNull();
    expect(field().value).toBe('');
  });

  it('dictates in Spanish after what is written, with the orb listening, until pressed again', () => {
    vi.stubGlobal('SpeechRecognition', FakeRecognition);
    renderChat();
    fireEvent.change(field(), { target: { value: 'Oye,' } });

    const dictate = screen.getByRole('button', { name: 'Dictar' });
    expect(tools()).toEqual(['Adjuntar archivos', 'Dictar', 'Enviar pregunta']);
    expect(dictate.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(dictate);
    const recognition = FakeRecognition.last!;
    expect(recognition).toMatchObject({
      lang: 'es-MX',
      continuous: true,
      interimResults: true,
      started: true,
    });
    expect(dictate.getAttribute('aria-pressed')).toBe('true');
    expect(field().getAttribute('placeholder')).toBe('Te escucho…');

    recognition.hear('¿cuándo llega', ' la cimbra?');
    expect(field().value).toBe('Oye, ¿cuándo llega la cimbra?');
    expect(screen.getByRole('img', { name: /escuchando/ })).toBeDefined();

    fireEvent.click(dictate);
    expect(recognition.stopped).toBe(true);
    expect(dictate.getAttribute('aria-pressed')).toBe('false');
    // The last words still come in after the press, until the engine ends.
    recognition.hear('¿cuándo llega', ' la cimbra al nivel 7?');
    expect(field().value).toBe('Oye, ¿cuándo llega la cimbra al nivel 7?');
    act(() => recognition.onend?.());
    recognition.hear('nada más');
    expect(field().value).toBe('Oye, ¿cuándo llega la cimbra al nivel 7?');
  });

  it('lets typing or sending take over from the voice, and says what stopped it', () => {
    vi.stubGlobal('webkitSpeechRecognition', FakeRecognition);
    renderChat();
    const dictate = screen.getByRole('button', { name: 'Dictar' });

    fireEvent.click(dictate);
    const first = FakeRecognition.last!;
    fireEvent.change(field(), { target: { value: 'Mejor lo escribo' } });
    expect(first.aborted).toBe(true);
    expect(dictate.getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(dictate);
    const second = FakeRecognition.last!;
    second.hear('¿Cómo va la fachada?');
    fireEvent.keyDown(field(), { key: 'Enter' });
    expect(second.aborted).toBe(true);
    expect(
      screen.getByText('Mejor lo escribo ¿Cómo va la fachada?', { selector: 'article p' }),
    ).toBeDefined();

    fireEvent.click(dictate);
    act(() => FakeRecognition.last!.onerror?.({ error: 'not-allowed' }));
    act(() => FakeRecognition.last!.onend?.());
    const said = within(composer()).getByText('Permite el micrófono para dictar.');
    expect(said.getAttribute('aria-live')).toBe('polite');
    expect(dictate.getAttribute('aria-pressed')).toBe('false');
  });
});
