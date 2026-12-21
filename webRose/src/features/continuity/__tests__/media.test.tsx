import { render, fireEvent, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { Media, mediaType } from '../media';
it('reproduce un adjunto solo a petición y limita los saltos', () => {
  render(
    <Media type="video/mp4" file={{ name: 'Obra.mp4', image: false, data: 'AA==', added: '' }} />,
  );
  const node = screen.getByLabelText('Obra.mp4') as HTMLVideoElement;
  expect(node.autoplay).toBe(false);
  Object.defineProperty(node, 'duration', { value: 3 });
  fireEvent.loadedMetadata(node);
  fireEvent.click(screen.getByText('Avanzar 5 s'));
  expect(node.currentTime).toBe(3);
  fireEvent.click(screen.getByText('Retroceder 5 s'));
  expect(node.currentTime).toBe(0);
  fireEvent.error(node);
  expect(screen.getByRole('alert').textContent).toContain('Descarga');
});
it('restringe los tipos de reproducción', () => {
  expect(mediaType('wav')).toBe('audio/wav');
  expect(mediaType('html')).toBeUndefined();
});
