import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CriticalPathSummary, getSchedule, SchedulePage } from '..';

describe('schedule', () => {
  it('counts critical activities in the dashboard summary', async () => {
    const { criticalPath } = await getSchedule();
    render(<CriticalPathSummary items={criticalPath} />);

    expect(screen.getByText('2 en riesgo')).toBeDefined();
    expect(screen.getAllByRole('listitem')).toHaveLength(criticalPath.length);
  });

  it('renders the schedule for the given project', async () => {
    render(<SchedulePage projectName="Obra de prueba" schedule={await getSchedule()} />);

    expect(screen.getByRole('heading', { level: 1, name: 'Programa de obra' })).toBeDefined();
    expect(screen.getByText('Obra de prueba · revisión 18')).toBeDefined();
    expect(screen.getByRole('table', { name: /programa maestro/ })).toBeDefined();
  });
});
