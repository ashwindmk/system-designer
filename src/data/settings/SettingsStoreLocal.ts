import type { DiagramId } from '../../domain/model/diagram';
import type { SettingsStore, ThemeChoice, ToolView } from '../../domain/ports/SettingsStore';

const THEME_KEY = 'system-designer.theme';
const TOOL_VIEW_KEY = 'system-designer.tool-view';
const LAST_OPENED_KEY = 'system-designer.last-opened';

/** `storage` is a function because merely reading `window.localStorage` throws when it is blocked. */
export class SettingsStoreLocal implements SettingsStore {
  constructor(private readonly storage: () => Storage) {}

  theme(): ThemeChoice {
    const value = this.read(THEME_KEY);
    return value === 'light' || value === 'dark' ? value : 'system';
  }

  setTheme(theme: ThemeChoice): void {
    this.write(THEME_KEY, theme);
  }

  toolView(): ToolView {
    return this.read(TOOL_VIEW_KEY) === 'icons' ? 'icons' : 'list';
  }

  setToolView(view: ToolView): void {
    this.write(TOOL_VIEW_KEY, view);
  }

  lastOpened(): DiagramId | null {
    return this.read(LAST_OPENED_KEY);
  }

  setLastOpened(id: DiagramId): void {
    this.write(LAST_OPENED_KEY, id);
  }

  private read(key: string): string | null {
    try {
      return this.storage().getItem(key);
    } catch {
      return null; // Blocked storage: settings are a convenience, so defaults are enough.
    }
  }

  private write(key: string, value: string): void {
    try {
      this.storage().setItem(key, value);
    } catch {
      // Blocked or full storage: the choice still applies until the page is closed.
    }
  }
}
