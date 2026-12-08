import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DrivePage, getDriveIndex } from '..';

describe('DrivePage', () => {
  it('renders folders, documents and activity for the given project', async () => {
    const drive = await getDriveIndex();
    render(<DrivePage projectName="Obra de prueba" drive={drive} />);

    expect(screen.getByRole('heading', { level: 1, name: 'Evidencia de obra' })).toBeDefined();
    expect(screen.getByText('Planos, evidencia y actas de Obra de prueba.')).toBeDefined();
    expect(screen.getByText(`${drive.folders.length} carpetas`)).toBeDefined();
    expect(screen.getByText(`${drive.documents.length} archivos`)).toBeDefined();
  });
});
