import { Lexer, type Token, Tokenizer, type Tokens } from 'marked';

/** Words in one look. A line break in the text starts a new line. */
export interface Span {
  readonly text: string;
  readonly bold: boolean;
  readonly italic: boolean;
  readonly struck: boolean;
  readonly code: boolean;
}

export const HEADING_LEVELS = [1, 2, 3, 4, 5] as const;
export type HeadingLevel = (typeof HEADING_LEVELS)[number];

export interface Block {
  /** Null for regular text. */
  readonly heading: HeadingLevel | null;
  readonly spans: readonly Span[];
  /** Whether an empty line is above it. */
  readonly gap: boolean;
  /** The bullet or number in front of it, if any. */
  readonly marker: string | null;
  /** The longest marker of each list around it, from the outside in. */
  readonly lists: readonly string[];
  /** Blocks of the same outermost list have the same number. */
  readonly group: number;
}

type Look = Omit<Span, 'text'>;

const PLAIN: Look = { bold: false, italic: false, struck: false, code: false };
const BULLET = '•';

class TextTokenizer extends Tokenizer {
  /** A line of dashes below words does not make them a heading. */
  override lheading(): undefined {
    return undefined;
  }
}

function spansOf(tokens: readonly Token[], look: Look): readonly Span[] {
  return tokens.flatMap((token): readonly Span[] => {
    switch (token.type) {
      case 'strong':
        return spansOf(token.tokens ?? [], { ...look, bold: true });
      case 'em':
        return spansOf(token.tokens ?? [], { ...look, italic: true });
      case 'del':
        return spansOf(token.tokens ?? [], { ...look, struck: true });
      case 'codespan':
        return [{ ...look, code: true, text: token.text }];
      case 'br':
        return [{ ...look, text: '\n' }];
      case 'text':
      case 'escape':
        return [{ ...look, text: token.text }];
      default:
        // Links, pictures and HTML are shown as typed.
        return [{ ...look, text: token.raw }];
    }
  });
}

const EMPTY_LINE_AFTER = /\n[ \t]*\n\s*$/;

type Place = Pick<Block, 'lists' | 'group'>;

function blocksOf(tokens: readonly Token[], place: Place): readonly Block[] {
  const blocks: Block[] = [];
  let gap = false;
  for (const [index, token] of tokens.entries()) {
    if (token.type !== 'space') {
      // Lists in a list belong to the outermost one.
      const group = place.lists.length > 0 ? place.group : index;
      const [first, ...rest] = blocksIn(token, { ...place, group });
      if (first) blocks.push({ ...first, gap: gap || first.gap }, ...rest);
    }
    gap = EMPTY_LINE_AFTER.test(token.raw);
  }
  return blocks;
}

function blocksIn(token: Token, place: Place): readonly Block[] {
  const block = { ...place, heading: null, gap: false, marker: null };
  switch (token.type) {
    case 'list':
      return listBlocks(token as Tokens.List, place);
    case 'heading': {
      const heading = HEADING_LEVELS.find((level) => level === Math.min(token.depth, 5));
      if (!heading || token.text === '') break;
      return [{ ...block, heading, spans: spansOf(token.tokens ?? [], PLAIN) }];
    }
    case 'paragraph':
    case 'text':
      return [{ ...block, spans: spansOf(token.tokens ?? [], PLAIN) }];
  }
  return [{ ...block, spans: [{ ...PLAIN, text: token.raw.trimEnd() }] }];
}

function listBlocks({ ordered, start, loose, items }: Tokens.List, place: Place): readonly Block[] {
  const markerAt = (index: number): string => (ordered ? `${Number(start) + index}.` : BULLET);
  const lists = [...place.lists, markerAt(items.length - 1)];
  return items.flatMap((item, index) => {
    const marker = markerAt(index);
    const gap = loose && index > 0;
    const [box] = item.tokens;
    const isTask = box?.type === 'checkbox';
    const tokens = isTask ? item.tokens.slice(1) : item.tokens;
    const typed = isTask ? [{ ...PLAIN, text: box.raw }] : [];
    const [first, ...rest] = blocksOf(tokens, { ...place, lists });
    // An item that starts with another list, or has no words yet, still shows its marker.
    if (!first || first.marker !== null) {
      const empty = { ...place, lists, heading: null, spans: typed, gap, marker };
      return first ? [empty, first, ...rest] : [empty];
    }
    return [{ ...first, spans: [...typed, ...first.spans], gap, marker }, ...rest];
  });
}

export function readMarkdown(source: string): readonly Block[] {
  const lexer = new Lexer({ gfm: true, tokenizer: new TextTokenizer() });
  return blocksOf(lexer.lex(source), { lists: [], group: 0 });
}
