import { cn } from '@/shared/lib/cn';
import { Icon } from '@/shared/ui/icon';
import type { AgentReply } from '../model/conversation';

type Suggestion = Pick<AgentReply, 'prompt' | 'label' | 'icon'>;

/**
 * Prepared questions as short chips; each one asks its full prompt. On small screens they stay on
 * one line that scrolls sideways instead of stacking under the composer.
 */
export function SuggestionChips({
  suggestions,
  onSend,
  className,
}: {
  suggestions: Suggestion[];
  onSend: (prompt: string) => void;
  className?: string;
}) {
  if (suggestions.length === 0) return null;
  return (
    <div
      className={cn(
        'flex gap-2 overflow-x-auto [mask-image:linear-gradient(to_right,#000_85%,transparent)] [scrollbar-width:none] sm:flex-wrap sm:overflow-visible sm:[mask-image:none] [&::-webkit-scrollbar]:hidden',
        className,
      )}
      aria-label="Consultas sugeridas"
      role="group"
    >
      {suggestions.map(({ prompt, label, icon }) => (
        <button
          key={prompt}
          type="button"
          title={prompt}
          onClick={() => onSend(prompt)}
          className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-line py-1.5 pl-2.5 pr-3.5 text-[13px] text-muted transition-[color,background-color,border-color] duration-200 hover:border-control-line hover:bg-raised hover:text-ink"
        >
          {icon ? <Icon name={icon} size={16} /> : null}
          {label}
        </button>
      ))}
    </div>
  );
}
