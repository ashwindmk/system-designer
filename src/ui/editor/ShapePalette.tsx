import type { ReactElement } from 'react';
import { version } from '../../../package.json';
import { TOOL_SECTIONS, type Tool, toolLabel } from '../../domain/model/tools';
import type { Palette } from '../shapes/palette';
import { TOOL_ICONS } from '../shapes/toolIcons';
import { writeDraggedTool } from './dragType';

/** The release date as yyyy.mm.dd. npm allows no zero before the month or day. */
const RELEASE = version
  .split('.')
  .map((part) => part.padStart(2, '0'))
  .join('.');

interface ShapePaletteProps {
  readonly palette: Palette;
  readonly onAdd: (tool: Tool) => void;
}

/** Drag a shape onto the canvas, or click it to add it in the middle. */
export function ShapePalette({ palette, onAdd }: ShapePaletteProps): ReactElement {
  return (
    <div className="sidebar">
      <nav className="palette" aria-label="Tools">
        {TOOL_SECTIONS.map(({ label, tools }) => (
          <section key={label} aria-label={label}>
            <h2>{label}</h2>
            {tools.map((tool) => {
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
          </section>
        ))}
      </nav>
      <footer className="version">{RELEASE} · © 2026 Ashwin Dinesh</footer>
    </div>
  );
}
