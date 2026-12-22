import type { ReactNode } from 'react';
import { ProgramNotes } from '@/features/schedule';

/**
 * The Programa's addresses (`?programa=`, `&revision=`) share this layout, so the line that says
 * what was just done to a program outlives the move to the program it shows.
 */
export default function ProgramaLayout({ children }: { children: ReactNode }) {
  return <ProgramNotes>{children}</ProgramNotes>;
}
