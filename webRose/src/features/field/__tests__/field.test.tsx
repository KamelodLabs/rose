import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { filterByEvidence } from '../model/field-task';
import { FieldPage } from '..';
import { fieldTasksFixture as tasks } from './field-fixture';

describe('filterByEvidence', () => {
  it('keeps every task for "all" and filters by evidence otherwise', () => {
    expect(filterByEvidence(tasks, 'all')).toHaveLength(tasks.length);
    expect(filterByEvidence(tasks, 'audio').every((task) => task.evidence.includes('audio'))).toBe(
      true,
    );
  });
});

describe('FieldPage', () => {
  it('filters the board by evidence kind', () => {
    render(<FieldPage projectName="Torre Alba" tasks={tasks} />);

    expect(screen.getByText(`${tasks.length} tareas del turno`)).toBeDefined();
    expect(
      screen.getByText(`${tasks.length} tareas visibles · validación de supervisión`),
    ).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Con audio' }));
    const withAudio = filterByEvidence(tasks, 'audio').length;
    expect(
      screen.getByText(`${withAudio} tareas visibles · validación de supervisión`),
    ).toBeDefined();
  });

  it('shows an obra without reports as its own, empty, with no demo actions', () => {
    render(<FieldPage projectName="Escuela CETIS 112" tasks={[]} />);

    expect(screen.getByRole('heading', { level: 1, name: 'Campo' })).toBeDefined();
    expect(
      screen.getByRole('heading', { name: 'Aún no hay reportes de campo en Escuela CETIS 112' }),
    ).toBeDefined();
    expect(screen.getByText('Foto geolocalizada')).toBeDefined();
    expect(screen.queryByText('Tablero de campo')).toBeNull();
    expect(screen.queryByRole('button', { name: /reporte/i })).toBeNull();
    expect(screen.getByRole('link', { name: 'Ver evidencia' }).getAttribute('href')).toBe(
      '/evidencia',
    );
  });
});
