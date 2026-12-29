import type { ReactElement } from 'react';
import { version } from '../../../package.json';
import { TOOLS, type Tool, toolLabel } from '../../domain/model/tools';
import type { Palette } from '../shapes/palette';
import { TOOL_ICONS } from '../shapes/toolIcons';
import { writeDraggedTool } from './dragType';

interface ShapePaletteProps {
  readonly palette: Palette;
  readonly onAdd: (tool: Tool) => void;
}

/** Drag a shape onto the canvas, or click it to add it in the middle. */
export function ShapePalette({ palette, onAdd }: ShapePaletteProps): ReactElement {
  return (
    <div className="sidebar">
      <nav className="palette" aria-label="Shapes">
        <h2>Shapes</h2>
        {TOOLS.map((tool) => {
          const Icon = TOOL_ICONS[tool];
          return (
            <button
              key={tool}
              type="button"
              className="button"
              draggable
              onDragStart={(event) => writeDraggedTool(event.dataTransfer, tool)}
              onClick={() => onAdd(tool)}
            >
              <Icon size={18} color={palette.icons[tool]} aria-hidden="true" />
              {toolLabel(tool)}
            </button>
          );
        })}
      </nav>
      <footer className="version">v{version} · © 2026 Ashwin Dinesh</footer>
    </div>
  );
}
