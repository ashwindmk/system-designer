import type { SettingsStore, ToolView } from '../../domain/ports/SettingsStore';
import { Observable } from '../Observable';

export interface ToolListState {
  readonly view: ToolView;
}

/** Remembers how the user likes to see the tools. */
export class ToolListViewModel extends Observable<ToolListState> {
  constructor(private readonly settings: SettingsStore) {
    super({ view: settings.toolView() });
  }

  toggle(): void {
    const view = this.getSnapshot().view === 'list' ? 'icons' : 'list';
    this.settings.setToolView(view);
    this.setState({ view });
  }
}
