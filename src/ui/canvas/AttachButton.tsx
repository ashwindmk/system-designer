import { Link2, Link2Off } from 'lucide-react';
import type { ReactElement } from 'react';

interface AttachButtonProps {
  readonly attached: boolean;
  readonly onChange: (attached: boolean) => void;
}

/** Switches a boundary between moving alone and moving together with the shapes inside it. */
export function AttachButton({ attached, onChange }: AttachButtonProps): ReactElement {
  const Icon = attached ? Link2 : Link2Off;
  return (
    <button
      type="button"
      className="attach-button nodrag nopan"
      aria-label="Move with shapes inside"
      aria-pressed={attached}
      title={
        attached
          ? 'Attached: shapes inside move along. Click to detach.'
          : 'Detached: moves alone. Click to attach the shapes inside.'
      }
      onClick={() => onChange(!attached)}
      // Otherwise a quick second click would open the label editor.
      onDoubleClick={(event) => event.stopPropagation()}
    >
      <Icon size={16} aria-hidden="true" />
    </button>
  );
}
