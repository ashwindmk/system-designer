import type { Drawing } from '../../domain/edit/details';
import type { DiagramDrawer, DrawError } from '../../domain/ports/DiagramDrawer';
import { Observable } from '../Observable';

const DELAY = 300;

export interface PreviewState {
  /** Belongs to an older text while a newer one is drawn or cannot be drawn. */
  readonly drawing: Drawing | null;
  readonly error: DrawError | null;
}

/** Draws text while it is typed. Only the result for the latest text counts. */
export class DrawingPreview extends Observable<PreviewState> {
  private latest = '';
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly drawer: DiagramDrawer) {
    super({ drawing: null, error: null });
  }

  /** Waits for a pause in typing. */
  change(text: string): void {
    this.latest = text;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.draw(text), DELAY);
  }

  async draw(text: string): Promise<void> {
    this.latest = text;
    const result = await this.drawer.draw(text);
    if (this.latest !== text) return;
    this.setState(
      result.ok
        ? { drawing: { text, picture: result.value }, error: null }
        : { ...this.getSnapshot(), error: result.error },
    );
  }
}
