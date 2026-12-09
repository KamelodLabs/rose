import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ProgramNotes } from '..';
import { useProgramNote } from '../components/program-notes';

function Speaker() {
  const { note, say } = useProgramNote();
  return (
    <>
      <button type="button" onClick={() => say('Programa cerrado.')}>
        Decir
      </button>
      <button type="button" onClick={() => say(null)}>
        Callar
      </button>
      <p>{note ?? 'nada'}</p>
    </>
  );
}

describe('ProgramNotes', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('says what was just done for a few seconds, or until something else is opened', () => {
    render(
      <ProgramNotes>
        <Speaker />
      </ProgramNotes>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Decir' }));
    expect(screen.getByText('Programa cerrado.')).toBeDefined();
    act(() => vi.advanceTimersByTime(7900));
    expect(screen.getByText('Programa cerrado.')).toBeDefined();
    act(() => vi.advanceTimersByTime(100));
    expect(screen.getByText('nada')).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: 'Decir' }));
    fireEvent.click(screen.getByRole('button', { name: 'Callar' }));
    expect(screen.getByText('nada')).toBeDefined();
  });

  it('is needed above whatever says a note', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<Speaker />)).toThrow('useProgramNote needs <ProgramNotes> above it');
  });
});
