import { LayoutGrid, List } from 'lucide-react';
import { type FormEvent, type ReactElement, useState, useSyncExternalStore } from 'react';
import { version } from '../../../package.json';
import { searchTools, type Tool, toolLabel } from '../../domain/model/tools';
import type { Palette } from '../shapes/palette';
import { TOOL_ICONS } from '../shapes/toolIcons';
import { writeDraggedTool } from './dragType';
import { ToolButton } from './ToolButton';
import type { ToolListViewModel } from './ToolListViewModel';

/** The release date as yyyy.mm.dd. npm allows no zero before the month or day. */
const RELEASE = version
  .split('.')
  .map((part) => part.padStart(2, '0'))
  .join('.');

interface ShapePaletteProps {
  readonly toolList: ToolListViewModel;
  readonly palette: Palette;
  readonly onAdd: (tool: Tool) => void;
}

/** Drag a shape onto the canvas, or click it to add it in the middle. */
export function ShapePalette({ toolList, palette, onAdd }: ShapePaletteProps): ReactElement {
  const { view } = useSyncExternalStore(toolList.subscribe, toolList.getSnapshot);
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
          <ToolButton
            icon={List}
            label="Show as list"
            pressed={view === 'list'}
            onClick={() => toolList.show('list')}
          />
          <ToolButton
            icon={LayoutGrid}
            label="Show as icons"
            pressed={view === 'icons'}
            onClick={() => toolList.show('icons')}
          />
        </form>
      </search>
      <nav className="palette" data-view={view} aria-label="Tools">
        {sections.map(({ label, tools }) => (
          <section key={label} aria-label={label}>
            <h2>{label}</h2>
            <div className="tools">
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
                    <span className="tool-name">{toolLabel(tool)}</span>
                  </button>
                );
              })}
            </div>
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
