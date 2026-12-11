import { Icon, type IconName } from '@/shared/ui/icon';

export type Requirement = { label: string; done: boolean };

type RequirementsProps = {
  /** What the requirements are for, as it reads before them: `Para activar`. */
  label: string;
  items: Requirement[];
};

/**
 * Each need of an action, while any is missing: its ring fills and its check draws itself once it
 * is met (globals.css). With nothing missing it goes, and the action's button, armed, says so.
 */
export function Requirements({ label, items }: RequirementsProps) {
  if (items.every((item) => item.done)) return null;
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
      <span aria-hidden="true" className="text-muted">
        {label}
      </span>
      <ul aria-label={label} className="flex flex-wrap items-center gap-x-3 gap-y-1">
        {items.map((item) => (
          <li key={item.label} data-done={item.done ? '' : undefined} className="req">
            <svg viewBox="0 0 14 14" aria-hidden="true" className="req__mark">
              <circle cx="7" cy="7" r="5.75" />
              <path d="m4.4 7.2 1.8 1.8 3.5-3.7" pathLength={1} />
            </svg>
            {item.label}
            <span className="sr-only">{item.done ? ': listo' : ': falta'}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

type ArmButtonProps = {
  label: string;
  ready: boolean;
  pending: boolean;
  /** Without it the button submits its form. */
  onClick?: () => void;
  icon?: IconName;
  /** A keyboard shortcut that does the same, shown at its end: `⌘↵`. */
  shortcut?: string;
};

/**
 * A place's main action that waits: grey while something is missing, it arms itself once nothing
 * is, a run of grain crossing it as it turns primary and its glyph playing; while saving, its dots
 * flow (DESIGN.md 4.3, 4.5).
 */
export function ArmButton({
  label,
  ready,
  pending,
  onClick,
  icon = 'circle-check',
  shortcut,
}: ArmButtonProps) {
  return (
    <button
      type={onClick ? 'button' : 'submit'}
      disabled={pending || !ready}
      data-ready={ready ? '' : undefined}
      onClick={onClick}
      className="arm"
    >
      <Icon name={icon} size={16} play={ready} />
      <span>{pending ? 'Guardando' : label}</span>
      {pending ? (
        <span aria-hidden="true" className="pending-dots">
          <i />
          <i />
          <i />
        </span>
      ) : null}
      {shortcut && !pending ? (
        <kbd aria-hidden="true" className="keycap">
          {shortcut}
        </kbd>
      ) : null}
    </button>
  );
}
