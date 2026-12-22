import { fireEvent, render, screen } from '@testing-library/react';
import { it, expect } from 'vitest';
import { sampleProgram } from './program-fixture';
import { RevisionReview } from '../components/revision-review';
it('isolates assignments between projects and lists changes to the last day', () => {
  const previous = { ...sampleProgram, activities: sampleProgram.activities.slice(0, 1) };
  const open = (scope: string) =>
    render(<RevisionReview scope={scope} current={sampleProgram} previous={previous} />);
  let ui = open('A');
  expect(screen.getAllByText(/Agregada/)[0]).toBeDefined();
  fireEvent.change(screen.getAllByLabelText('Responsable')[0]!, { target: { value: 'Julia' } });
  fireEvent.click(screen.getAllByText('Guardar asignación')[0]!);
  ui.unmount();
  ui = open('B');
  expect(screen.queryByDisplayValue('Julia')).toBeNull();
  ui.unmount();
  open('A');
  expect(screen.getByDisplayValue('Julia')).toBeDefined();
});
