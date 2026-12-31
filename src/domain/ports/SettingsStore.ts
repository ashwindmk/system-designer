import type { DiagramId } from '../model/diagram';

export type ThemeChoice = 'system' | 'light' | 'dark';
export type ToolView = 'list' | 'icons';

/** When storage is blocked, reads return defaults and writes do nothing. */
export interface SettingsStore {
  theme(): ThemeChoice;
  setTheme(theme: ThemeChoice): void;
  toolView(): ToolView;
  setToolView(view: ToolView): void;
  lastOpened(): DiagramId | null;
  setLastOpened(id: DiagramId): void;
}
