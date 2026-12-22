import { useState, useRef, useCallback } from 'react';
import type { FileRef } from '@/shared/continuity/project';
import { Button } from '@/shared/ui/button';

const types = new Map([
  ['mp3', 'audio/mpeg'],
  ['m4a', 'audio/mp4'],
  ['wav', 'audio/wav'],
  ['mp4', 'video/mp4'],
  ['webm', 'video/webm'],
  ['mov', 'video/quicktime'],
]);
export function mediaType(format: string) {
  return types.get(format);
}
function time(value: number) {
  return Math.floor(value / 60) + ':' + String(Math.floor(value % 60)).padStart(2, '0');
}
export function Media({ file, type }: { file: FileRef; type: string }) {
  const player = useRef<HTMLMediaElement | null>(null);
  const [failed, fail] = useState(false);
  const [duration, length] = useState(0);
  const [position, set] = useState(0);
  const video = type.startsWith('video/');
  const src = 'data:' + type + ';base64,' + file.data;
  const props = {
    src,
    controls: true,
    preload: 'metadata',
    'aria-label': file.name,
    ref: useCallback((node: HTMLMediaElement | null) => {
      if (!node && player.current && !player.current.paused) player.current.pause();
      player.current = node;
    }, []),
    onError: () => fail(true),
    onLoadedMetadata: () => length(player.current?.duration ?? 0),
    onTimeUpdate: () => set(player.current?.currentTime ?? 0),
  };
  function seek(seconds: number) {
    const node = player.current;
    if (node) node.currentTime = Math.max(0, Math.min(duration, node.currentTime + seconds));
  }
  if (failed)
    return (
      <p role="alert" className="max-w-sm">
        Este navegador no pudo reproducir el archivo. Descarga el original para abrirlo con otro
        reproductor.
      </p>
    );
  return (
    <section className="grid w-[min(76vw,44rem)] gap-3">
      {video ? (
        <video {...props} playsInline className="max-h-[55dvh] w-full rounded-control bg-black" />
      ) : (
        <audio {...props} className="w-full" />
      )}
      {duration > 0 && Number.isFinite(duration) && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="mr-auto text-sm tabular-nums">
            {time(position)} / {time(duration)}
          </span>
          <Button size="sm" variant="secondary" onClick={() => seek(-5)}>
            Retroceder 5 s
          </Button>
          <Button size="sm" variant="secondary" onClick={() => seek(5)}>
            Avanzar 5 s
          </Button>
          <select
            aria-label="Velocidad de reproducción"
            className="rounded-control border border-line bg-canvas p-2"
            defaultValue="1"
            onChange={(e) => {
              if (player.current) player.current.playbackRate = Number(e.target.value);
            }}
          >
            {[0.5, 0.75, 1, 1.25, 1.5, 2].map((rate) => (
              <option key={rate} value={rate}>
                {rate}×
              </option>
            ))}
          </select>
        </div>
      )}
    </section>
  );
}
