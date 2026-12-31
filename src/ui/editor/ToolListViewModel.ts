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

  show(view: ToolView): void {
    this.settings.setToolView(view);
    this.setState({ view });
  }
}
