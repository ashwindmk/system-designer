import type { Mermaid } from 'mermaid';
import { MAX_PICTURE_LENGTH, type Picture } from '../../domain/model/diagram';
import { err, ok, type Result } from '../../domain/model/result';
import {
  APP_COLOURS_MARK,
  type DiagramDrawer,
  type DrawError,
} from '../../domain/ports/DiagramDrawer';

export const SVG_ADDRESS = 'data:image/svg+xml;charset=utf-8,';

const NO_TYPE = 'Start with a kind of diagram, such as "flowchart LR" or "sequenceDiagram".';

/** The kinds that take all their colours from the theme. Others look wrong without their own. */
const PLAIN_KINDS = /^(flowchart|sequence|class|state|er$|block|requirement)/;
/** A theme named in the text, whose colours the user wants to see. */
const NAMES_THEME = /\btheme(Variables|CSS)?["']?\s*:/;
/** A fixed colour in a tag, such as one set by "style" or "classDef" in the text. */
const FIXED_COLOUR =
  /<[^>]*\b(fill|stroke|color)(="|:)\s*(?!none|url|var|inherit|currentColor|transparent|context)[^>]*>/;

/** Gives the picture a definite size: browsers disagree on how to scale one without. */
export function toPicture(svg: string): Picture | null {
  const [, , width = 0, height = 0] = (/^<svg\b[^>]*? viewBox="([^"]*)"/.exec(svg)?.[1] ?? '')
    .split(' ')
    .map(Number);
  if (!(width > 0 && height > 0)) return null;
  const sized = svg.replace(/^<svg\b[^>]*? width="100%"/, (start) =>
    start.replace(/ width="100%"$/, ` width="${width}" height="${height}"`),
  );
  return { source: SVG_ADDRESS + encodeURIComponent(sized), width, height };
}

const invalid = (message: string): Result<Picture, DrawError> => err({ kind: 'invalid', message });

export class DiagramDrawerMermaid implements DiagramDrawer {
  private mermaid: Promise<Mermaid> | null = null;
  private previous: Promise<unknown> = Promise.resolve();
  private count = 0;

  /** `colours` are the light colours of the app, by the names of Mermaid's theme variables. */
  constructor(private readonly colours: Readonly<Record<string, string>>) {}

  /** One at a time, because Mermaid measures text on the page and shares its settings. */
  draw(text: string): Promise<Result<Picture, DrawError>> {
    const next = this.previous.then(() => this.drawNow(text));
    this.previous = next;
    return next;
  }

  private async drawNow(text: string): Promise<Result<Picture, DrawError>> {
    this.mermaid ??= import('mermaid').then((module) => module.default);
    const mermaid = await this.mermaid.catch(() => null);
    if (!mermaid) {
      this.mermaid = null; // The next call tries again.
      return err({ kind: 'unavailable' });
    }
    try {
      const inAppColours = PLAIN_KINDS.test(mermaid.detectType(text)) && !NAMES_THEME.test(text);
      mermaid.initialize({
        startOnLoad: false,
        // No scripts, and no links or pictures from other sites. The text cannot change this.
        securityLevel: 'stricter',
        suppressErrorRendering: true,
        ...(inAppColours
          ? { theme: 'base', themeVariables: this.colours }
          : { theme: 'default', themeVariables: {} }),
      });
      const { svg } = await mermaid.render(`mermaid-${this.count++}`, text);
      const root = svg.indexOf('>');
      const followsTheme = inAppColours && !FIXED_COLOUR.test(svg.slice(root + 1));
      const picture = toPicture(
        followsTheme ? svg.replace('<svg', `<svg${APP_COLOURS_MARK}`) : svg,
      );
      if (!picture) return invalid('There is nothing to draw yet.');
      if (picture.source.length > MAX_PICTURE_LENGTH) return err({ kind: 'tooLarge' });
      // Finds the rare text that gives a damaged picture, such as one with control characters.
      const image = new Image();
      image.src = picture.source;
      await image.decode();
      return ok(picture);
    } catch (error) {
      if (error instanceof DOMException) return invalid('This text cannot be shown as a picture.');
      const message = error instanceof Error ? error.message : String(error);
      return invalid(message.startsWith('No diagram type') ? NO_TYPE : message);
    }
  }
}
