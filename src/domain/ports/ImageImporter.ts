import type { Picture } from '../model/diagram';
import type { Result } from '../model/result';

export type ImportError = {
  readonly kind: 'tooLarge' | 'unsupportedType' | 'unreadable';
};

/** Turns a picture file into a new, safe picture. */
export interface ImageImporter {
  read(file: Blob): Promise<Result<Picture, ImportError>>;
}
