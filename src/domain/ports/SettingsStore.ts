import type { DiagramId } from '../model/diagram';

export type ThemeChoice = 'system' | 'light' | 'dark';

/** When storage is blocked, reads return defaults and writes do nothing. */
export interface SettingsStore {
  theme(): ThemeChoice;
  setTheme(theme: ThemeChoice): void;
  lastOpened(): DiagramId | null;
  setLastOpened(id: DiagramId): void;
}
