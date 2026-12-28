import type { Result } from '../model/result';

export interface RenderedSvg {
  readonly markup: string;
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
