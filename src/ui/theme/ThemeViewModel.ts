import type { SettingsStore } from '../../domain/ports/SettingsStore';
import { Observable } from '../Observable';

export interface ThemeState {
  readonly isDark: boolean;
}

/** Follows the system theme until the user picks one. */
export class ThemeViewModel extends Observable<ThemeState> {
  private isFollowingSystem: boolean;

  constructor(
    private readonly settings: SettingsStore,
    systemDark: MediaQueryList,
  ) {
    const choice = settings.theme();
    super({ isDark: choice === 'system' ? systemDark.matches : choice === 'dark' });
    this.isFollowingSystem = choice === 'system';
    systemDark.addEventListener('change', ({ matches }) => {
      if (this.isFollowingSystem) this.setState({ isDark: matches });
    });
  }

  toggle(): void {
    this.isFollowingSystem = false;
    const isDark = !this.getSnapshot().isDark;
    this.settings.setTheme(isDark ? 'dark' : 'light');
    this.setState({ isDark });
  }
}
