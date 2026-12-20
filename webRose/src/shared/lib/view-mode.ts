'use client';
import { createContext, useContext } from 'react';
export const ViewMode = createContext(false);
export function useViewOnly() {
  return useContext(ViewMode);
}
