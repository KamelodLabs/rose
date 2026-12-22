import type { FileRef } from './project';

const types: Record<string, string> = {
  jpeg: 'image/jpeg',
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  heic: 'image/heic',
  pdf: 'application/pdf',
};
export const mime = (name: string) => types[name.split('.').pop()?.toLowerCase() ?? ''];

export function fileURL(file: FileRef) {
  return 'data:' + (mime(file.name) ?? 'application/octet-stream') + ';base64,' + file.data;
}

// Files already live on the device. Keep their intrinsic dimensions in the browser
// and their contents out of framework sizing diagnostics.
export function AttachmentPhoto({
  file,
  alt = file.name,
  onError,
  onSize,
  className,
}: {
  file: FileRef;
  alt?: string;
  onError?: () => void;
  onSize?: (ratio: number) => void;
  className: string;
}) {
  return (
    <picture className="contents">
      <img
        draggable={false}
        onLoad={(e) => onSize?.(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight)}
        onError={onError}
        src={fileURL(file)}
        alt={alt}
        decoding="async"
        className={className}
      />
    </picture>
  );
}
