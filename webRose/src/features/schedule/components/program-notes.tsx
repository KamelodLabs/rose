'use client';

import { createContext, use, useEffect, useState, type ReactNode } from 'react';

/** How long the line saying what was just done stays. */
const NOTE_MS = 8000;

type ProgramNote = {
  /** What was just done to a program; `null` when there is nothing to say. */
  note: string | null;
  say: (text: string | null) => void;
};

const NoteContext = createContext<ProgramNote | null>(null);

/**
 * Holds the line that says what was just done to a program (DEC-027, DEC-028) for a few seconds.
 * It lives in the Programa's layout, above the page: a save or a change moves to another address
 * (`?programa=`), and Next keeps a separate page state for each address, so a line kept in the
 * page would stay behind on the address it was said on.
 */
export function ProgramNotes({ children }: { children: ReactNode }) {
  const [note, setNote] = useState<{ text: string } | null>(null);

  useEffect(() => {
    if (!note) return;
    const timer = window.setTimeout(() => setNote(null), NOTE_MS);
    return () => window.clearTimeout(timer);
  }, [note]);

  return (
    <NoteContext
      value={{
        note: note?.text ?? null,
        say: (text) => setNote(text === null ? null : { text }),
      }}
    >
      {children}
    </NoteContext>
  );
}

/** The line in force and how to say the next one; needs ProgramNotes above. */
export function useProgramNote(): ProgramNote {
  const context = use(NoteContext);
  if (!context) throw new Error('useProgramNote needs <ProgramNotes> above it');
  return context;
}
