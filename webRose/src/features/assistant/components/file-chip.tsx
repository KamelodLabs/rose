import { Icon } from '@/shared/ui/icon';
import type { ChatFile } from '../model/conversation';

/**
 * A file attached to a question: its glyph and name, in the composer with a button that takes it
 * off, and under the question once it is sent.
 */
export function FileChip({ file, onRemove }: { file: ChatFile; onRemove?: () => void }) {
  return (
    <span className="inline-flex h-8 max-w-56 items-center gap-2 rounded-[10px] bg-[color-mix(in_oklab,var(--ink)_6%,transparent)] pr-1.5 pl-2.5 text-[13px] text-ink shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--ink)_10%,transparent)]">
      <Icon name={file.kind === 'image' ? 'image' : 'file-text'} size={16} className="text-muted" />
      <span className="truncate">{file.name}</span>
      {onRemove ? (
        <button
          type="button"
          aria-label={`Quitar ${file.name}`}
          onClick={onRemove}
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-muted transition-colors duration-200 hover:bg-[color-mix(in_oklab,var(--ink)_10%,transparent)] hover:text-ink"
        >
          <Icon name="x" size={14} />
        </button>
      ) : (
        <span aria-hidden="true" className="w-1" />
      )}
    </span>
  );
}
