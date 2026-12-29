import { ArrowDown, ArrowUp, Trash2 } from 'lucide-react';
import type { ReactElement } from 'react';
import { ToolButton } from './ToolButton';

interface RowButtonsProps {
  /** Names the row for screen readers. */
  readonly title: string;
  readonly isFirst: boolean;
  readonly isLast: boolean;
  readonly onMove: (by: -1 | 1) => void;
  readonly onRemove: () => void;
}

export function RowButtons(props: RowButtonsProps): ReactElement {
  const { title, isFirst, isLast, onMove, onRemove } = props;
  return (
    <>
      <ToolButton
        icon={ArrowUp}
        label={`Move ${title} up`}
        disabled={isFirst}
        onClick={() => onMove(-1)}
      />
      <ToolButton
        icon={ArrowDown}
        label={`Move ${title} down`}
        disabled={isLast}
        onClick={() => onMove(1)}
      />
      <ToolButton icon={Trash2} label={`Remove ${title}`} onClick={onRemove} />
    </>
  );
}
