import type { Result } from '../model/result';

export interface RenderedSvg {
  readonly markup: string;
  /** Addresses of the pictures in `markup`. */
  readonly pictures: readonly string[];
  readonly width: number;
  readonly height: number;
}

export type EncodeError =
  | { readonly kind: 'encodingFailed' }
  /** The PDF code is loaded on demand, which fails when offline. */
  | { readonly kind: 'pdfModuleUnavailable' };

export interface ImageEncoder {
  toPng(svg: RenderedSvg): Promise<Result<Blob, EncodeError>>;
  toPdf(svg: RenderedSvg): Promise<Result<Blob, EncodeError>>;
}
