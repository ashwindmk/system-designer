import {
  ArrowLeftRight,
  ArrowRight,
  Circle,
  Cloud,
  Copy,
  Ellipsis,
  Minus,
  Pencil,
  Redo2,
  Shapes,
  Square,
  Trash2,
  Undo2,
} from 'lucide-react';
import { type ReactElement, type ReactNode, useState } from 'react';
import { hasContents } from '../../domain/model/nodeTypes';
import type { EditorState, EditorViewModel } from './EditorViewModel';
import { IconPicker } from './IconPicker';
import { SHORTCUTS } from './shortcuts';
import { ToolButton } from './ToolButton';

interface ToolbarProps {
  readonly editor: EditorViewModel;
  readonly state: EditorState;
  /** Shown before and after the editing tools. */
  readonly start?: ReactNode;
  readonly end?: ReactNode;
}

const OUTLINE_BUTTONS = [
  { outline: 'box', icon: Square, label: 'Box outline' },
  { outline: 'round', icon: Circle, label: 'Round outline' },
  { outline: 'cloud', icon: Cloud, label: 'Cloud outline' },
] as const;

export function Toolbar({ editor, state, start, end }: ToolbarProps): ReactElement {
  const { content, selection, canUndo, canRedo } = state;
  const [isPickingIcon, setIsPickingIcon] = useState(false);
  const hasIcon = content.nodes.some(({ id, type }) => type === 'icon' && selection.has(id));
  const [selected, another] = content.nodes.filter(({ id }) => selection.has(id));
  const editable = !another && selected && hasContents(selected.type) ? selected : null;
  const arrows = content.arrows.filter(({ id }) => selection.has(id));
  const boundaries = content.nodes.flatMap((node) =>
    node.type === 'boundary' && selection.has(node.id) ? [node] : [],
  );
  const all = (matches: (arrow: (typeof arrows)[number]) => boolean): boolean =>
    arrows.every(matches);

  return (
    <>
      <header className="toolbar">
        {start}
        <div className="toolbar-group">
          <ToolButton
            icon={Undo2}
            label="Undo"
            shortcut={SHORTCUTS.undo}
            disabled={!canUndo}
            onClick={() => editor.undo()}
          />
          <ToolButton
            icon={Redo2}
            label="Redo"
            shortcut={SHORTCUTS.redo}
            disabled={!canRedo}
            onClick={() => editor.redo()}
          />
        </div>
        <div className="toolbar-group">
          <ToolButton
            icon={Copy}
            label="Duplicate"
            shortcut={SHORTCUTS.duplicate}
            disabled={!content.nodes.some(({ id }) => selection.has(id))}
            onClick={() => editor.duplicateSelection()}
          />
          <ToolButton
            icon={Trash2}
            label="Delete"
            shortcut={SHORTCUTS.delete}
            disabled={selection.size === 0}
            onClick={() => editor.deleteSelection()}
          />
        </div>
        {hasIcon && (
          <div className="toolbar-group">
            <ToolButton icon={Shapes} label="Change icon" onClick={() => setIsPickingIcon(true)} />
          </div>
        )}
        {editable && (
          <div className="toolbar-group">
            <ToolButton
              icon={Pencil}
              label="Edit contents"
              onClick={() => editor.startEditing(editable.id)}
            />
          </div>
        )}
        {boundaries.length > 0 && (
          <fieldset className="toolbar-group" aria-label="Boundary outline">
            {OUTLINE_BUTTONS.map(({ outline, icon, label }) => (
              <ToolButton
                key={outline}
                icon={icon}
                label={label}
                pressed={boundaries.every((boundary) => boundary.outline === outline)}
                onClick={() => editor.setSelectedOutlines(outline)}
              />
            ))}
          </fieldset>
        )}
        {arrows.length > 0 && (
          <fieldset className="toolbar-group" aria-label="Arrow style">
            <ToolButton
              icon={Minus}
              label="Solid line (synchronous)"
              pressed={all(({ line }) => line === 'solid')}
              onClick={() => editor.styleSelectedArrows({ line: 'solid' })}
            />
            <ToolButton
              icon={Ellipsis}
              label="Dashed line (asynchronous)"
              pressed={all(({ line }) => line === 'dashed')}
              onClick={() => editor.styleSelectedArrows({ line: 'dashed' })}
            />
            <ToolButton
              icon={ArrowRight}
              label="One-way"
              pressed={all(({ direction }) => direction === 'oneWay')}
              onClick={() => editor.styleSelectedArrows({ direction: 'oneWay' })}
            />
            <ToolButton
              icon={ArrowLeftRight}
              label="Two-way"
              pressed={all(({ direction }) => direction === 'twoWay')}
              onClick={() => editor.styleSelectedArrows({ direction: 'twoWay' })}
            />
          </fieldset>
        )}
        <div className="toolbar-spacer" />
        {end}
      </header>
      {isPickingIcon && (
        <IconPicker
          title="Change icon"
          onPick={(icon) => {
            editor.setSelectedIcons(icon);
            setIsPickingIcon(false);
          }}
          onClose={() => setIsPickingIcon(false)}
        />
      )}
    </>
  );
}
