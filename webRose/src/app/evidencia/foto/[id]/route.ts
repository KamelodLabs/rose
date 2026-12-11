import { getEvidencePhoto } from '@/features/evidence';

/**
 * A photo of the evidence, as it was received, or with `?mini` its small copy for lists. Stored
 * once and never changed (docs/product/02-dominio.md), so the browser keeps it.
 */
export async function GET(request: Request, { params }: RouteContext<'/evidencia/foto/[id]'>) {
  const { id } = await params;
  const mini = new URL(request.url).searchParams.has('mini');
  const photo = await getEvidencePhoto(id, mini ? 'mini' : 'original');
  if (!photo) return new Response('No existe esa foto.', { status: 404 });
  return new Response(new Uint8Array(photo.bytes), {
    headers: {
      'Content-Type': photo.type,
      'Cache-Control': 'private, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': 'sandbox',
    },
  });
}
