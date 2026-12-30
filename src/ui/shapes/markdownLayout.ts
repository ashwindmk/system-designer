import type { TextAlign } from '../../domain/model/diagram';
import type { Size } from '../../domain/model/nodeTypes';
import type { Block, HeadingLevel, Span } from './markdown';
import { FONT_SIZE, type Font, LINE_HEIGHT, type MeasureText } from './text';

interface TextLook {
  readonly size: number;
  readonly lineHeight: number;
}

const REGULAR: TextLook = { size: FONT_SIZE, lineHeight: LINE_HEIGHT };
const HEADINGS: Readonly<Record<HeadingLevel, TextLook>> = {
  1: { size: 32, lineHeight: 40 },
  2: { size: 26, lineHeight: 34 },
  3: { size: 22, lineHeight: 28 },
  4: { size: 18, lineHeight: 24 },
  5: { size: 16, lineHeight: 22 },
};

/** Between a block and the one above it, when there is an empty line. */
const GAP = 8;
const MIN_INDENT = 20;
const MARKER_GAP = 6;
/** Fixed-width letters look larger than others of the same size. */
const CODE_SCALE = 0.9;

export interface Piece {
  readonly text: string;
  readonly font: Font;
  readonly size: number;
  readonly struck: boolean;
  readonly code: boolean;
  readonly width: number;
}

export interface TextLine extends TextLook {
  readonly pieces: readonly Piece[];
  /** Where its aligned side is. */
  readonly x: number;
  readonly align: TextAlign;
  /** Left edge of its words. */
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly marker: string | null;
}

export interface MarkdownLayout extends Size {
  readonly lines: readonly TextLine[];
  /** Whether a word was too long for a line. */
  readonly breaksWord: boolean;
}

const SHARES = { left: 0, center: 0.5, right: 1 } as const;

const widthOf = (pieces: readonly Piece[]): number =>
  pieces.reduce((sum, { width }) => sum + width, 0);

function fontOf({ bold, italic, code }: Span, isHeading: boolean): Font {
  if (bold || isHeading) {
    if (italic) return code ? 'monoBoldItalic' : 'boldItalic';
    return code ? 'monoBold' : 'bold';
  }
  if (italic) return code ? 'monoItalic' : 'italic';
  return code ? 'mono' : 'normal';
}

/** Adds words to the end of a line, measured together with those before them in the same look. */
function join(line: readonly Piece[], next: readonly Piece[], measure: MeasureText): Piece[] {
  const joined = [...line];
  for (const piece of next) {
    const last = joined.at(-1);
    if (last && last.font === piece.font && last.struck === piece.struck) {
      const text = last.text + piece.text;
      joined[joined.length - 1] = { ...last, text, width: measure(text, last.font, last.size) };
    } else {
      joined.push(piece);
    }
  }
  return joined;
}

/** The longest start of the pieces that fits, and what is left. */
function splitAt(
  pieces: readonly Piece[],
  room: number,
  measure: MeasureText,
): readonly [readonly Piece[], readonly Piece[]] {
  let left = room;
  for (const [index, piece] of pieces.entries()) {
    if (piece.width <= left) {
      left -= piece.width;
      continue;
    }
    let head = '';
    for (const character of piece.text) {
      if (measure(head + character, piece.font, piece.size) > left) break;
      head += character;
    }
    const part = (text: string): Piece[] =>
      text === '' ? [] : [{ ...piece, text, width: measure(text, piece.font, piece.size) }];
    return [
      [...pieces.slice(0, index), ...part(head)],
      [...part(piece.text.slice(head.length)), ...pieces.slice(index + 1)],
    ];
  }
  return [pieces, []];
}

/** The first character on its own, so that a very narrow box still makes progress. */
function splitFirst(
  pieces: readonly Piece[],
  measure: MeasureText,
): readonly [readonly Piece[], readonly Piece[]] {
  const [first, ...rest] = pieces;
  if (!first) return [[], []];
  const text = [...first.text][0] ?? '';
  const tail = first.text.slice(text.length);
  const sized = (part: string): Piece => ({
    ...first,
    text: part,
    width: measure(part, first.font, first.size),
  });
  return [[sized(text)], tail === '' ? rest : [sized(tail), ...rest]];
}

interface BrokenLines {
  readonly lines: readonly (readonly Piece[])[];
  readonly breaksWord: boolean;
}

function breakLines(block: Block, room: number, measure: MeasureText): BrokenLines {
  const base = block.heading ? HEADINGS[block.heading].size : FONT_SIZE;
  const lines: (readonly Piece[])[] = [];
  let breaksWord = false;
  let line: readonly Piece[] = [];
  let space: readonly Piece[] = [];
  let word: readonly Piece[] = [];

  const endWord = (): void => {
    if (word.length === 0) return;
    const joined = join(join(line, space, measure), word, measure);
    if (line.length === 0 || widthOf(joined) <= room) {
      line = joined;
    } else {
      lines.push(line);
      line = word;
    }
    while (widthOf(line) > room) {
      let [head, rest] = splitAt(line, room, measure);
      if (head.length === 0) [head, rest] = splitFirst(line, measure);
      if (rest.length === 0) break;
      lines.push(head);
      line = rest;
      breaksWord = true;
    }
    word = [];
    space = [];
  };

  for (const span of block.spans) {
    const font = fontOf(span, block.heading !== null);
    const size = span.code ? base * CODE_SCALE : base;
    const { struck, code } = span;
    for (const part of span.text.split(/(\s+)/)) {
      if (part === '') continue;
      const isSpace = part.trim() === '';
      if (isSpace) endWord();
      if (isSpace && part.includes('\n')) {
        lines.push(line);
        line = [];
        space = [];
      } else {
        const text = isSpace ? ' ' : part;
        const piece = { text, font, size, struck, code, width: measure(text, font, size) };
        if (!isSpace) word = join(word, [piece], measure);
        else if (line.length > 0) space = [piece];
      }
    }
  }
  endWord();
  lines.push(line);
  return { lines, breaksWord };
}

/** Breaks markdown into lines for a box of the given width, starting at its top. */
export function layoutMarkdown(
  blocks: readonly Block[],
  width: number,
  align: TextAlign,
  measure: MeasureText,
): MarkdownLayout {
  const indentOf = ({ lists }: Block): number =>
    lists.reduce((sum, marker) => sum + Math.max(MIN_INDENT, measure(marker) + MARKER_GAP), 0);
  const broken = blocks.map((block) => {
    const indent = indentOf(block);
    const { lines, breaksWord } = breakLines(block, width - indent, measure);
    return { block, indent, lines, breaksWord };
  });

  const listWidths = new Map<number, number>();
  let widest = 0;
  for (const { block, indent, lines } of broken) {
    const needed = indent + Math.max(0, ...lines.map(widthOf));
    widest = Math.max(widest, needed);
    if (indent > 0) {
      listWidths.set(block.group, Math.max(needed, listWidths.get(block.group) ?? 0));
    }
  }

  let top = 0;
  const lines = broken.flatMap(({ block, indent, lines: pieces }, index) => {
    const look = block.heading ? HEADINGS[block.heading] : REGULAR;
    if (block.gap && index > 0) top += GAP;
    const share = SHARES[align];
    return pieces.map((line, position): TextLine => {
      const lineWidth = widthOf(line);
      const listWidth = listWidths.get(block.group) ?? 0;
      const left = indent > 0 ? (width - listWidth) * share + indent : (width - lineWidth) * share;
      const placed: TextLine = {
        ...look,
        pieces: line,
        // Placed by the aligned side, so that letters of another width in a viewer do no harm.
        x: indent > 0 ? left : width * share,
        align: indent > 0 ? 'left' : align,
        left,
        top,
        width: lineWidth,
        marker: position === 0 ? block.marker : null,
      };
      top += look.lineHeight;
      return placed;
    });
  });
  return {
    lines,
    width: widest,
    height: top,
    breaksWord: broken.some(({ breaksWord }) => breaksWord),
  };
}

/** Leaves out the lines that do not fit, but never the first. */
export function cutLayout(
  { lines, ...layout }: MarkdownLayout,
  box: Size,
  measure: MeasureText,
): MarkdownLayout & { readonly truncated: boolean } {
  const kept = lines.filter(
    ({ top, lineHeight }, index) => index === 0 || top + lineHeight <= box.height,
  );
  const last = kept.at(-1);
  if (!last || kept.length === lines.length) return { ...layout, lines, truncated: false };

  const mark = (font: Font, size: number): Piece => {
    const text = '…';
    return { text, font, size, struck: false, code: false, width: measure(text, font, size) };
  };
  const end = last.pieces.at(-1);
  const ellipsis = end ? mark(end.font, end.size) : mark('normal', last.size);
  const start = last.align === 'left' ? last.x : 0;
  const [head] = splitAt(last.pieces, box.width - start - ellipsis.width, measure);
  const pieces = [...head, ellipsis];
  const width = widthOf(pieces);
  const left = last.align === 'left' ? last.x : (box.width - width) * SHARES[last.align];
  return {
    ...layout,
    lines: [...kept.slice(0, -1), { ...last, pieces, width, left }],
    height: last.top + last.lineHeight,
    truncated: true,
  };
}
