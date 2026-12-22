import type { ReactNode } from 'react';

/** What stopped a record from being saved, said where it was being made. */
export function FormError({ children }: { children: ReactNode }) {
  return (
    <p
      role="alert"
      className="rise rounded-control border border-danger/25 bg-danger-bg px-3 py-2 text-xs text-danger"
    >
      {children}
    </p>
  );
}
