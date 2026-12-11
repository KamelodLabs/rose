'use client';

import { useEffect, useRef } from 'react';
import { photoType } from '../model/issue';

/**
 * Evidencia's shortcuts, for reporting fast (DEC-033): `N` starts a report, photos dragged over the
 * page bring the viewfinder to the pointer, and photos dropped or pasted (⌘V) anywhere on the page
 * go into the report, which opens. A form that takes photos itself (a closing) keeps its own.
 */

type Shortcuts = {
  reporting: boolean;
  onOpen: () => void;
  onPhotos: (files: File[]) => void;
  onAim: (clientX: number, clientY: number) => void;
  onRelease: () => void;
};

function typing(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}

/** The key that goes with a letter for a shortcut: `⌘` on Apple's devices, `Ctrl` elsewhere. */
export function modifierKey(): string {
  if (typeof navigator === 'undefined') return 'Ctrl';
  return /Mac|iPhone|iPad/.test(navigator.userAgent) ? '⌘' : 'Ctrl';
}

/** The photos in a drop or a paste. */
export function imagesIn(transfer: DataTransfer | null): File[] {
  return [...(transfer?.files ?? [])].filter((file) => photoType(file.name, file.type) !== null);
}

function carriesFiles(event: DragEvent): boolean {
  return [...(event.dataTransfer?.types ?? [])].includes('Files');
}

export function usePageShortcuts(shortcuts: Shortcuts): void {
  const latest = useRef(shortcuts);
  useEffect(() => {
    latest.current = shortcuts;
  });

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const plain = !event.metaKey && !event.ctrlKey && !event.altKey;
      if (event.key.toLowerCase() !== 'n' || !plain || typing(event.target)) return;
      if (latest.current.reporting) return;
      event.preventDefault();
      latest.current.onOpen();
    };
    const onDrag = (event: DragEvent) => {
      if (!carriesFiles(event)) return;
      // Taken here, a photo dropped anywhere goes into the report, never opens in the tab.
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
      latest.current.onAim(event.clientX, event.clientY);
    };
    const onLeave = (event: DragEvent) => {
      if (event.relatedTarget === null) latest.current.onRelease();
    };
    const onDrop = (event: DragEvent) => {
      if (!carriesFiles(event)) return;
      event.preventDefault();
      latest.current.onRelease();
      const images = imagesIn(event.dataTransfer);
      if (images.length > 0) latest.current.onPhotos(images);
    };
    const onPaste = (event: ClipboardEvent) => {
      const images = imagesIn(event.clipboardData);
      if (images.length === 0) return;
      event.preventDefault();
      latest.current.onPhotos(images);
    };
    const listeners = [
      ['keydown', onKey],
      ['dragenter', onDrag],
      ['dragover', onDrag],
      ['dragleave', onLeave],
      ['drop', onDrop],
      ['paste', onPaste],
    ] as const;
    for (const [type, listener] of listeners)
      window.addEventListener(type, listener as EventListener);
    return () => {
      for (const [type, listener] of listeners) {
        window.removeEventListener(type, listener as EventListener);
      }
    };
  }, []);
}
