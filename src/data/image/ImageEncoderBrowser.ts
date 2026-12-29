import { err, ok, type Result } from '../../domain/model/result';
import type { EncodeError, ImageEncoder, RenderedSvg } from '../../domain/ports/ImageEncoder';

const PNG_SCALE = 2;
const PDF_SCALE = 3;
/** Browsers refuse, or silently blank, canvases much larger than this. */
const MAX_CANVAS_SIDE = 8192;

const POINTS_PER_PIXEL = 0.75;
/** Largest page side that PDF viewers reliably support. */
const MAX_PAGE_SIDE = 14_400;

async function load(address: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = address;
  await image.decode();
  return image;
}

async function draw(svg: RenderedSvg, scale: number): Promise<HTMLCanvasElement> {
  // Firefox leaves out an SVG inside an SVG unless it has loaded it before. A damaged picture is
  // left out, as on the canvas, and does not stop the export.
  await Promise.allSettled(svg.pictures.map(load));
  const url = URL.createObjectURL(new Blob([svg.markup], { type: 'image/svg+xml' }));
  try {
    const image = await load(url);
    const fitted = Math.min(scale, MAX_CANVAS_SIDE / Math.max(svg.width, svg.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(svg.width * fitted));
    canvas.height = Math.max(1, Math.round(svg.height * fitted));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('2D canvas is not available');
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

const toPngBlob = (canvas: HTMLCanvasElement): Promise<Blob | null> =>
  new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));

export class ImageEncoderBrowser implements ImageEncoder {
  async toPng(svg: RenderedSvg): Promise<Result<Blob, EncodeError>> {
    try {
      const blob = await toPngBlob(await draw(svg, PNG_SCALE));
      return blob ? ok(blob) : err({ kind: 'encodingFailed' });
    } catch {
      return err({ kind: 'encodingFailed' });
    }
  }

  async toPdf(svg: RenderedSvg): Promise<Result<Blob, EncodeError>> {
    const module = await import('jspdf').catch(() => null);
    if (!module) return err({ kind: 'pdfModuleUnavailable' });
    try {
      const canvas = await draw(svg, PDF_SCALE);
      const scale = Math.min(POINTS_PER_PIXEL, MAX_PAGE_SIDE / Math.max(svg.width, svg.height));
      const width = svg.width * scale;
      const height = svg.height * scale;
      const pdf = new module.jsPDF({
        unit: 'pt',
        format: [width, height],
        orientation: width > height ? 'landscape' : 'portrait',
        compress: true,
      });
      pdf.addImage(canvas, 'PNG', 0, 0, width, height, undefined, 'FAST');
      return ok(pdf.output('blob'));
    } catch {
      return err({ kind: 'encodingFailed' });
    }
  }
}
