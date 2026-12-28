import type { EncodeError, ImageEncoder } from '../../domain/ports/ImageEncoder';
import type { DocumentSession } from '../editor/DocumentSession';
import { Observable } from '../Observable';
import { renderSvg } from '../shapes/renderSvg';
import type { MeasureText } from '../shapes/text';

export type ImageFormat = 'png' | 'svg' | 'pdf';

export interface ExportState {
  readonly busy: boolean;
  readonly error: EncodeError | null;
}

const MIME_TYPES: Readonly<Record<ImageFormat, string>> = {
  png: 'image/png',
  svg: 'image/svg+xml',
  pdf: 'application/pdf',
};

/** Turns the open diagram into an image or PDF file. */
export class ExportViewModel extends Observable<ExportState> {
  constructor(
    private readonly session: DocumentSession,
    private readonly encoder: ImageEncoder,
    private readonly measure: MeasureText,
  ) {
    super({ busy: false, error: null });
  }

  /** Null when the export failed; the reason is in the state. */
  async export(format: ImageFormat): Promise<File | null> {
    const { name, content } = this.session.toBackup();
    const svg = renderSvg(content, this.measure);
    const toFile = (data: BlobPart): File =>
      new File([data], `${name}.${format}`, { type: MIME_TYPES[format] });
    if (format === 'svg') return toFile(svg.markup);

    this.setState({ busy: true, error: null });
    const result = await (format === 'png' ? this.encoder.toPng(svg) : this.encoder.toPdf(svg));
    this.setState({ busy: false, error: result.ok ? null : result.error });
    return result.ok ? toFile(result.value) : null;
  }

  clearError(): void {
    this.setState({ error: null });
  }
}
