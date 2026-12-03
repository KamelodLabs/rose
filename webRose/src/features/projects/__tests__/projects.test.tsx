import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { getActiveProject, getProjects, ProjectsTable, ProjectSwitcher } from '..';

describe('projects api', () => {
  it('scopes the workspace to the first project of the portfolio', async () => {
    const [projects, active] = await Promise.all([getProjects(), getActiveProject()]);
    expect(projects.length).toBeGreaterThan(1);
    expect(active).toEqual(projects[0]);
  });
});

describe('ProjectsTable', () => {
  it('renders one row per project with signed deviation', async () => {
    const projects = await getProjects();
    render(<ProjectsTable projects={projects} />);

    expect(screen.getByText(`${projects.length} proyectos`)).toBeDefined();
    expect(screen.getAllByRole('row')).toHaveLength(projects.length + 1);
    expect(screen.getByText('-3.5 pp')).toBeDefined();
    expect(screen.getByText('+2.5 pp')).toBeDefined();
  });
});

describe('ProjectSwitcher', () => {
  it('lists every project under an accessible label', async () => {
    const projects = await getProjects();
    render(<ProjectSwitcher projects={projects} />);

    const select = screen.getByLabelText('Proyecto activo');
    expect(select.querySelectorAll('option')).toHaveLength(projects.length);
  });

  it('reads as the chosen project name', async () => {
    const projects = await getProjects();
    const [first, second] = projects;
    const { container } = render(<ProjectSwitcher projects={projects} />);
    const name = () => container.querySelector('span[aria-hidden="true"]')?.textContent;

    expect(name()).toBe(first!.name);
    fireEvent.change(screen.getByLabelText('Proyecto activo'), { target: { value: second!.id } });
    expect(name()).toBe(second!.name);
  });
});
