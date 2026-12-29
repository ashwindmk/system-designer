import type { Picture } from '../../domain/model/diagram';
import { err, ok, type Result } from '../../domain/model/result';
import type { ImageImporter, ImportError } from '../../domain/ports/ImageImporter';

const MEGABYTE = 1024 * 1024;
const MAX_FILE_BYTES = 10 * MEGABYTE;
const MAX_PICTURE_BYTES = MEGABYTE;
const MAX_SIDE = 2000;
const JPEG_QUALITY = 0.85;
const SHRINK = 0.7;

const SVG_TYPE = 'image/svg+xml';
const TYPES: readonly string[] = ['image/png', 'image/jpeg', 'image/webp', SVG_TYPE];

/** Longest side at which an SVG is drawn, whatever size it names. */
const SVG_SIDE = 1000;
/** What browsers use for an SVG that names no size. */
const DEFAULT_SVG_SIZE = { width: 300, height: 150 };
const PIXELS_PER_UNIT: Readonly<Record<string, number>> = {
  '': 1,
  px: 1,
  pt: 96 / 72,
  pc: 16,
  in: 96,
  cm: 96 / 2.54,
  mm: 96 / 25.4,
};

/** Null for a length that depends on the page, such as "100%". */
function toPixels(length: string | null): number | null {
  const [, value, unit = ''] = /^\s*([\d.]+)\s*([a-z]*)\s*$/.exec(length ?? '') ?? [];
  const pixels = Number(value) * (PIXELS_PER_UNIT[unit] ?? Number.NaN);
  return pixels > 0 && Number.isFinite(pixels) ? pixels : null;
}

/** Gives an SVG a definite size: browsers disagree on how to scale one without. */
function sizeSvg(source: string): string {
  const root = new DOMParser().parseFromString(source, SVG_TYPE).documentElement;
  if (!(root instanceof SVGSVGElement)) throw new Error('Not an SVG');
  const [, , boxWidth = 0, boxHeight = 0] = (root.getAttribute('viewBox') ?? '')
    .trim()
    .split(/[\s,]+/)
    .map(Number);
  let size = { width: boxWidth, height: boxHeight };
  if (!(boxWidth > 0 && boxHeight > 0)) {
    const width = toPixels(root.getAttribute('width'));
    const height = toPixels(root.getAttribute('height'));
    size = width && height ? { width, height } : DEFAULT_SVG_SIZE;
    root.setAttribute('viewBox', `0 0 ${size.width} ${size.height}`);
  }
  const scale = SVG_SIDE / Math.max(size.width, size.height);
  for (const side of ['width', 'height'] as const) {
    root.setAttribute(side, `${size[side] * scale}`);
    // A size in the style would win over the attribute.
    for (const property of [side, `min-${side}`, `max-${side}`])
      root.style.removeProperty(property);
  }
  return new XMLSerializer().serializeToString(root);
}

const toDataUrl = (blob: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

async function load(file: Blob): Promise<HTMLImageElement> {
  const isSvg = file.type === SVG_TYPE;
  const picture = isSvg ? new Blob([sizeSvg(await file.text())], { type: SVG_TYPE }) : file;
  const image = new Image();
  // Not a blob address: a canvas showing an SVG with HTML in it from there cannot be read back.
  image.src = await toDataUrl(picture);
  await image.decode();
  return image;
}

function draw(image: HTMLImageElement, scale: number): CanvasRenderingContext2D {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('2D canvas is not available');
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return context;
}

function isOpaque(context: CanvasRenderingContext2D): boolean {
  const { data } = context.getImageData(0, 0, context.canvas.width, context.canvas.height);
  for (let alpha = 3; alpha < data.length; alpha += 4) {
    if (data[alpha] !== 255) return false;
  }
  return true;
}

function encode(canvas: HTMLCanvasElement, type: string): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Encoding failed'))),
      type,
      JPEG_QUALITY,
    );
  });
}

/** Encodes as PNG, or as JPEG when that is too large, and at a smaller size when both are. */
async function redraw(image: HTMLImageElement): Promise<Picture> {
  let scale = Math.min(1, MAX_SIDE / Math.max(image.naturalWidth, image.naturalHeight));
  for (;;) {
    const context = draw(image, scale);
    const { canvas } = context;
    let blob = await encode(canvas, 'image/png');
    if (blob.size > MAX_PICTURE_BYTES && isOpaque(context)) {
      blob = await encode(canvas, 'image/jpeg');
    }
    if (blob.size <= MAX_PICTURE_BYTES) {
      return { source: await toDataUrl(blob), width: canvas.width, height: canvas.height };
    }
    scale *= SHRINK;
  }
}

/**
 * Draws the file and keeps only the drawing, which leaves behind everything else in it, such as
 * scripts and location data.
 */
export class ImageImporterBrowser implements ImageImporter {
  async read(file: Blob): Promise<Result<Picture, ImportError>> {
    if (!TYPES.includes(file.type)) return err({ kind: 'unsupportedType' });
    if (file.size > MAX_FILE_BYTES) return err({ kind: 'tooLarge' });
    try {
      return ok(await redraw(await load(file)));
    } catch {
      return err({ kind: 'unreadable' });
    }
  }
}
