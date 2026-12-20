import { it, expect } from 'vitest';
import { within, screen, fireEvent, render } from '@testing-library/react';
import { Desk } from '../app/desk';
import { loadThread } from '../app/thread';
import { readEntries } from '../app/journal';
const work = { id: 'studio', name: 'Centro', activities: [], issues: [] };
it('persists review across reload, approves an alert, undoes and resumes', () => {
  const view = render(<Desk work={work} />);
  const field = screen.getByRole('textbox', { name: 'Pregunta al asistente' });
  fireEvent.change(field, { target: { value: 'Crea una alerta de acceso' } });
  fireEvent.submit(field.closest('form')!);
  fireEvent.change(screen.getByLabelText('Contenido de la propuesta'), {
    target: { value: 'Revisar puerta 2' },
  });
  view.unmount();
  render(<Desk work={work} />);
  expect(screen.getByDisplayValue('Revisar puerta 2')).toBeDefined();
  fireEvent.click(screen.getByRole('button', { name: 'Aprobar alerta' }));
  expect(readEntries(work.id)[0]?.body).toBe('Revisar puerta 2');
  fireEvent.click(screen.getByRole('button', { name: 'Deshacer' }));
  expect(readEntries(work.id)).toHaveLength(0);
  fireEvent.click(screen.getByRole('button', { name: 'Reanudar' }));
  expect(loadThread(work.id).goals[0]?.stage).toBe('review');
});
it('links an open risk to its source and distinguishes changed dates', () => {
  render(
    <Desk
      work={{
        ...work,
        id: 'sources',
        issues: [
          {
            number: 3,
            title: 'Puntal pendiente',
            place: 'Acceso',
            status: 'open',
            assignee: 'Rosa',
          },
        ],
        plan: {
          title: 'Norte',
          days: 10,
          rows: [],
          changes: {
            endDay: { from: 8, to: 10 },
            activities: [{ kind: 'moved', name: 'Colado', days: 2 }],
          },
        },
      }}
    />,
  );
  const ask = (value: string) => {
    const field = screen.getByRole('textbox', { name: 'Pregunta al asistente' });
    fireEvent.change(field, { target: { value } });
    fireEvent.submit(field.closest('form')!);
  };
  ask('¿Qué riesgos tenemos?');
  expect(
    within(screen.getByRole('log'))
      .getByRole('link', { name: /INC-003/ })
      .getAttribute('href'),
  ).toBe('/evidencia?incidencia=3');
  ask('Compara las revisiones');
  expect(screen.getByText('+2 días')).toBeDefined();
});
it('discovers tools without entering a prompt and reopens pending work', () => {
  render(<Desk work={{ ...work, id: 'menu' }} />);
  fireEvent.click(screen.getByRole('button', { name: 'Herramientas' }));
  fireEvent.click(screen.getByRole('button', { name: 'Programar resumen' }));
  expect(screen.getByRole('checkbox', { name: /Repetir cada semana/ })).toHaveProperty(
    'checked',
    true,
  );
  fireEvent.click(screen.getByRole('button', { name: /Historial/ }));
  const search = screen.getByLabelText('Buscar en el historial');
  fireEvent.change(search, { target: { value: 'Sin coincidencias' } });
  expect(screen.getByText('Sin resultados en esta obra.')).toBeDefined();
  fireEvent.change(search, { target: { value: 'VIERNES' } });
  const result = screen.getByRole('link', { name: /Cada viernes/ });
  fireEvent.click(result);
  expect(document.activeElement?.classList.contains('studio-result')).toBe(true);
});
it('offers a direct way to inspect assigned controls instead of a generic answer', () => {
  render(<Desk work={{ ...work, id: 'assignments' }} />);
  const field = screen.getByRole('textbox', { name: 'Pregunta al asistente' });
  fireEvent.change(field, { target: { value: '¿Hay inspecciones pendientes?' } });
  fireEvent.submit(field.closest('form')!);
  expect(screen.getByRole('link', { name: 'Ver seguimientos' }).getAttribute('href')).toBe(
    '/resumen?vista=control',
  );
});
it('returns keyboard focus to the command on Escape or outside dismissal', () => {
  render(<Desk work={{ ...work, id: 'focus' }} />);
  const trigger = screen.getByRole('button', { name: 'Herramientas' });
  fireEvent.click(trigger);
  const action = screen.getByRole('button', { name: 'Proponer tareas' });
  action.focus();
  fireEvent.keyDown(action, { key: 'Escape' });
  expect(document.activeElement).toBe(trigger);
  fireEvent.click(trigger);
  fireEvent.pointerDown(document.body);
  expect(trigger.getAttribute('aria-expanded')).toBe('false');
});
