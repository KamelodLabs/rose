'use client';

import { createContext, useContext, type ReactNode } from 'react';

// Keep Next's page segment in the tree. The active client surface replaces the page body,
// never the router's children, and only one set of interactive controls is mounted.
export const PairedSurface = createContext<ReactNode>(undefined);

export function RouteOutlet({ children }: { children: ReactNode }) {
  const paired = useContext(PairedSurface);
  return paired === undefined ? children : paired;
}
