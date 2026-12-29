// An SVG drawn as an image cannot load web fonts, so only system fonts are used.
export const FONTS = {
  normal: { family: 'Helvetica, Arial, sans-serif', weight: 400 },
  bold: { family: 'Helvetica, Arial, sans-serif', weight: 700 },
  mono: { family: 'Menlo, Consolas, monospace', weight: 400 },
} as const;
export type Font = keyof typeof FONTS;
export const FONT_SIZE = 14;
export const LINE_HEIGHT = 18;

export type MeasureText = (text: string, font?: Font, size?: number) => number;

export function createBrowserMeasure(): MeasureText {
  const context = document.createElement('canvas').getContext('2d');
  if (!context) throw new Error('2D canvas is not available');
  return (text, font = 'normal', size = FONT_SIZE) => {
    const { family, weight } = FONTS[font];
    context.font = `${weight} ${size}px ${family}`;
    return context.measureText(text).width;
  };
}

export interface WrappedText {
  readonly lines: readonly string[];
  readonly truncated: boolean;
}

const ELLIPSIS = '…';

/** Longest prefix that fits, never splitting a character such as an emoji. */
function fittingPrefix(text: string, maxWidth: number, measure: MeasureText): string {
  let prefix = '';
  for (const character of text) {
    if (measure(prefix + character) > maxWidth) break;
    prefix += character;
  }
  return prefix;
}

/** Text on one line, ending in an ellipsis when it is too wide. */
export function cutText(
  text: string,
  maxWidth: number,
  measure: MeasureText,
  font: Font = 'normal',
): string {
  const measureFont: MeasureText = (part) => measure(part, font);
  if (measureFont(text) <= maxWidth) return text;
  return fittingPrefix(text, maxWidth - measureFont(ELLIPSIS), measureFont) + ELLIPSIS;
}

/** SVG has no text wrapping, so labels are broken into lines here. */
export function wrapText(
  text: string,
  maxWidth: number,
  maxLines: number,
  measure: MeasureText,
): WrappedText {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const joined = line ? `${line} ${word}` : word;
    if (measure(joined) <= maxWidth) {
      line = joined;
      continue;
    }
    if (line) lines.push(line);
    let rest = word;
    while (measure(rest) > maxWidth) {
      // Take at least one character, so a very narrow width still makes progress.
      const head = fittingPrefix(rest, maxWidth, measure) || ([...rest][0] ?? rest);
      if (head === rest) break;
      lines.push(head);
      rest = rest.slice(head.length);
    }
    line = rest;
  }
  if (line) lines.push(line);
  if (lines.length <= maxLines) return { lines, truncated: false };

  const kept = lines.slice(0, maxLines);
  const last = kept.pop() ?? '';
  const shortened = fittingPrefix(last, maxWidth - measure(ELLIPSIS), measure);
  return { lines: [...kept, shortened + ELLIPSIS], truncated: true };
}
