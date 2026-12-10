import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DrivePage } from '..';
import { driveFixture as drive } from './drive-fixture';

describe('DrivePage', () => {
  it('renders folders, documents and activity for the given project', () => {
    render(<DrivePage projectName="Obra de prueba" drive={drive} />);

    expect(screen.getByRole('heading', { level: 1, name: 'Evidencia de obra' })).toBeDefined();
    expect(screen.getByText('Planos, evidencia y actas de Obra de prueba.')).toBeDefined();
    expect(screen.getByText(`${drive.folders.length} carpetas`)).toBeDefined();
    expect(screen.getByText(`${drive.documents.length} archivos`)).toBeDefined();
    expect(
      screen.getByText(
        `${drive.documents.length} archivos recientes · ${drive.folders.length} carpetas`,
      ),
    ).toBeDefined();
  });

  it('shows an obra without evidence as its own, empty, pointing at the field', () => {
    render(
      <DrivePage
        projectName="Escuela CETIS 112"
        drive={{ folders: [], documents: [], activity: [] }}
      />,
    );

    expect(
      screen.getByRole('heading', { name: 'Aún no hay evidencia de Escuela CETIS 112' }),
    ).toBeDefined();
    expect(screen.queryByRole('heading', { name: 'Carpetas' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Subir archivo' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Ver campo' }).getAttribute('href')).toBe('/campo');
  });
});
