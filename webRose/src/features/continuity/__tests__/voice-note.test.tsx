import { expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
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
