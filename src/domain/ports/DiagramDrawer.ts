import type { Picture } from '../model/diagram';
import type { Result } from '../model/result';

export type DrawError =
  /** The drawing code is loaded on demand, which fails when offline. */
  | { readonly kind: 'unavailable' }
  | { readonly kind: 'tooLarge' }
  /** `message` says what is wrong with the text, over one or more lines. */
  | { readonly kind: 'invalid'; readonly message: string };

/** In every picture that is drawn in the colours of the app, and so can follow its theme. */
export const APP_COLOURS_MARK = ' data-colours="app"';

/** Turns the text of a diagram into a picture of it. */
export interface DiagramDrawer {
  draw(text: string): Promise<Result<Picture, DrawError>>;
}
