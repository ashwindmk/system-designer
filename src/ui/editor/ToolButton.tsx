import type { LucideIcon } from 'lucide-react';
import type { ReactElement } from 'react';

interface ToolButtonProps {
  readonly icon: LucideIcon;
  readonly label: string;
  readonly shortcut?: string;
  readonly disabled?: boolean;
  readonly pressed?: boolean;
  readonly onClick: () => void;
}

export function ToolButton(props: ToolButtonProps): ReactElement {
  const { icon: Icon, label, shortcut, disabled, pressed, onClick } = props;
  return (
    <button
      type="button"
      className="button"
      aria-label={label}
      aria-pressed={pressed}
      title={shortcut ? `${label} (${shortcut})` : label}
      disabled={disabled}
      onClick={onClick}
    >
      <Icon size={18} aria-hidden="true" />
    </button>
  );
}
