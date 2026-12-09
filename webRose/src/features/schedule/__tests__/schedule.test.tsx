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

  it('renders the page around the streamed program, with no demo figures of its own', () => {
    render(<SchedulePage program={<p>Programa de la obra</p>} />);

    expect(screen.getByRole('heading', { level: 1, name: 'Programa de obra' })).toBeDefined();
    expect(screen.getByText('Programa de la obra')).toBeDefined();
    // What shows under the program comes from it (ProgramInsights), not from demo data.
    expect(screen.queryByRole('heading', { name: 'Costos y precios unitarios' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Explosión de insumos' })).toBeNull();
  });
});
