import type { ReactElement } from 'react';
import { NODE_TYPE_SPECS, NODE_TYPES, type NodeType } from '../../domain/model/nodeTypes';
import { NODE_ICONS } from '../shapes/nodeIcons';
import type { Palette } from '../shapes/palette';
import { writeDraggedType } from './dragType';

interface ShapePaletteProps {
  readonly palette: Palette;
  readonly onAdd: (type: NodeType) => void;
}

/** Drag a shape onto the canvas, or click it to add it in the middle. */
export function ShapePalette({ palette, onAdd }: ShapePaletteProps): ReactElement {
  return (
    <nav className="palette" aria-label="Shapes">
      <h2>Shapes</h2>
      {NODE_TYPES.map((type) => {
        const Icon = NODE_ICONS[type];
        return (
          <button
            key={type}
            type="button"
            className="button"
            draggable
            onDragStart={(event) => writeDraggedType(event.dataTransfer, type)}
            onClick={() => onAdd(type)}
          >
            <Icon size={18} color={palette.icons[type]} aria-hidden="true" />
            {NODE_TYPE_SPECS[type].label}
          </button>
        );
      })}
    </nav>
  );
}
