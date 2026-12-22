import { expect, it, vi } from 'vitest';
import { render, screen, fireEvent, within, cleanup } from '@testing-library/react';
import { PlanningView } from '../planning-views';
import type { Activity } from '@/shared/continuity/project';
it.each(['Tablero', 'Calendario'] as const)(
  'encuentra la última actividad en %s sin montar el grupo completo',
  (mode) => {
    const rows = Array.from(
      { length: 5000 },
      (_, i) =>
        ({
          id: String(i),
          title: 'Colado ' + i,
          owner: i === 4999 ? 'Ángel' : 'Ana',
          due: '2026-12-21',
        }) as Activity,
    );
    const open = vi.fn();
    render(
      <PlanningView mode={mode} rows={rows} open={open}>
        {null}
      </PlanningView>,
    );
    expect(screen.queryByText('Colado 4999')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Ver 5000 actividades/ }));
    const list = within(screen.getByRole('dialog'));
    fireEvent.click(list.getByText('Final'));
    expect(list.getByText('Colado 4999')).toBeDefined();
    fireEvent.change(list.getByRole('textbox'), { target: { value: 'angel' } });
    expect(list.queryByText('Colado 4998')).toBeNull();
    fireEvent.click(list.getByText('Colado 4999'));
    expect(open).toHaveBeenCalledWith(rows[4999]);
    expect(screen.queryByRole('dialog')).toBeNull();
    cleanup();
  },
);
