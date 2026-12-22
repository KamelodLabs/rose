import { expect, it, vi } from 'vitest';
import { act, render, screen, fireEvent } from '@testing-library/react';
import { VoiceNote } from '../voice-note';
import { dictate } from '../local-voice';
vi.mock('../local-voice', () => ({ available: async () => true, dictate: vi.fn() }));
async function open() {
  const change = vi.fn();
  render(<VoiceNote note="Planta baja." change={change} />);
  const button = await screen.findByRole('button', { name: 'Dictar nota' });
  const dialog = document.querySelector('dialog')!;
  dialog.showModal = () => dialog.setAttribute('open', '');
  dialog.close = () => dialog.removeAttribute('open');
  fireEvent.click(button);
  fireEvent.click(screen.getByText('Empezar a dictar'));
  return change;
}
it('keeps dictation editable and separate from the field note until accepted', async () => {
  vi.mocked(dictate).mockResolvedValueOnce('armado');
  const change = await open();
  const text = await screen.findByLabelText('Texto dictado');
  fireEvent.change(text, { target: { value: 'Acero recibido.' } });
  expect(change).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Añadir a la nota'));
  expect(change).toHaveBeenCalledWith('Planta baja. Acero recibido.');
});
it('aborts capture without overwriting the draft', async () => {
  vi.mocked(dictate).mockImplementationOnce((_signal, ready) => {
    ready(vi.fn());
    return new Promise(() => {});
  });
  const change = await open();
  fireEvent.click(screen.getByText('Cancelar'));
  expect(vi.mocked(dictate).mock.calls.at(-1)?.[0].aborted).toBe(true);
  expect(change).not.toHaveBeenCalled();
});

it('keeps the corrected transcript when a second attempt fails or the tab is hidden', async () => {
  vi.mocked(dictate).mockResolvedValueOnce('acero').mockRejectedValueOnce(Error('Sin red'));
  const change = await open();
  const text = await screen.findByLabelText('Texto dictado');
  fireEvent.change(text, { target: { value: 'Acero listo.' } });
  fireEvent.click(screen.getByText('Repetir'));
  expect(await screen.findByText('Sin red')).toBeTruthy();
  const hide = () => fireEvent(document, new Event('visibilitychange'));
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
  try {
    hide();
    expect(screen.getByLabelText<HTMLTextAreaElement>('Texto dictado').value).toBe('Acero listo.');
    vi.mocked(dictate).mockImplementationOnce((_signal, ready) => {
      ready(vi.fn());
      return new Promise(() => {});
    });
    fireEvent.click(screen.getByText('Repetir'));
    hide();
    expect(vi.mocked(dictate).mock.calls.at(-1)?.[0].aborted).toBe(true);
    expect(screen.getByLabelText<HTMLTextAreaElement>('Texto dictado').value).toBe('Acero listo.');
    expect(change).not.toHaveBeenCalled();
  } finally {
    hidden.mockRestore();
  }
});

it('allows restoring a correction after replacement and ignores a late result after timeout', async () => {
  vi.mocked(dictate).mockResolvedValueOnce('Losa').mockResolvedValueOnce('Otro');
  const change = await open();
  fireEvent.change(await screen.findByLabelText('Texto dictado'), {
    target: { value: 'Losa lista.' },
  });
  fireEvent.click(screen.getByText('Repetir'));
  fireEvent.click(await screen.findByText('Recuperar texto anterior'));
  expect(screen.getByLabelText<HTMLTextAreaElement>('Texto dictado').value).toBe('Losa lista.');
  let resolve!: (text: string) => void;
  vi.mocked(dictate).mockImplementationOnce((_signal, _ready, wait) => {
    wait();
    return new Promise((done) => {
      resolve = done;
    });
  });
  vi.useFakeTimers();
  try {
    fireEvent.click(screen.getByText('Repetir'));
    act(() => {
      vi.advanceTimersByTime(30000);
    });
    expect(screen.getByText(/tardó demasiado/)).toBeTruthy();
    await act(async () => resolve('respuesta tardía'));
    expect(change).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('Añadir a la nota'));
    expect(change).toHaveBeenCalledWith('Planta baja. Losa lista.');
  } finally {
    vi.useRealTimers();
  }
});
