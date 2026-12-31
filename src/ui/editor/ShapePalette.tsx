import { type FormEvent, type ReactElement, useState } from 'react';
import { version } from '../../../package.json';
import { searchTools, type Tool, toolLabel } from '../../domain/model/tools';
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
  const [query, setQuery] = useState('');
  const sections = searchTools(query);

  const addFirst = (event: FormEvent): void => {
    event.preventDefault();
    const first = sections[0]?.tools[0];
    if (!first || !query.trim()) return;
    onAdd(first);
    setQuery('');
  };

  return (
    <div className="sidebar">
      <search>
        <form className="tool-search" onSubmit={addFirst}>
          <input
            type="search"
            aria-label="Search tools"
            placeholder="Search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => event.key === 'Escape' && setQuery('')}
          />
        </form>
      </search>
      <nav className="palette" aria-label="Tools">
        {sections.map(({ label, tools }) => (
          <section key={label} className="tools" aria-label={label}>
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
        <p className="no-tools" role="status">
          {sections.length === 0 && 'No tools found'}
        </p>
      </nav>
      <footer className="version">{RELEASE} · © 2026 Ashwin Dinesh</footer>
    </div>
  );
}
