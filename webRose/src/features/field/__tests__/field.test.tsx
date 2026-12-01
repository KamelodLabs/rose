import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { filterByEvidence } from '../model/field-task';
import { FieldPage, getFieldTasks } from '..';

describe('filterByEvidence', () => {
  it('keeps every task for "all" and filters by evidence otherwise', async () => {
    const tasks = await getFieldTasks();
    expect(filterByEvidence(tasks, 'all')).toHaveLength(tasks.length);
    expect(filterByEvidence(tasks, 'audio').every((task) => task.evidence.includes('audio'))).toBe(
      true,
    );
  });
});

describe('FieldPage', () => {
  it('filters the board by evidence kind', async () => {
    const tasks = await getFieldTasks();
    render(<FieldPage projectName="Obra de prueba" tasks={tasks} />);

    expect(
      screen.getByText(`${tasks.length} tareas visibles · validación de supervisión`),
    ).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Con audio' }));
    const withAudio = filterByEvidence(tasks, 'audio').length;
    expect(
      screen.getByText(`${withAudio} tareas visibles · validación de supervisión`),
    ).toBeDefined();
  });
});
