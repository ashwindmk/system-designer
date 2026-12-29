import type { Language } from '../../domain/model/languages';

export type TokenKind = 'plain' | 'comment' | 'string' | 'number' | 'keyword' | 'name';

export interface Token {
  readonly kind: TokenKind;
  readonly text: string;
}

/** Patterns by the name of what they find. At each place in the text, the first match wins. */
type Rules = Readonly<Record<string, string>>;

const combine = (rules: Rules): RegExp =>
  new RegExp(
    Object.entries(rules)
      .map(([name, pattern]) => `(?<${name}>${pattern})`)
      .join('|'),
    'gu',
  );

// Comments and quoted text also match when they are not closed. Besides colouring half-typed text,
// this keeps the search fast, because a match that has begun never fails and starts again.

const SLASH_COMMENTS = String.raw`\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$)`;
const HASH_COMMENTS = String.raw`#[^\n]*`;

const quotedLine = (quote: string): string =>
  String.raw`${quote}[^${quote}\\\n]*(?:\\[^\n][^${quote}\\\n]*)*(?:${quote}|\\?(?=\n|$))`;
const quotedBlock = (quotes: string): string =>
  String.raw`${quotes}(?:[^\\]|\\[\s\S])*?(?:${quotes}|\\?$)`;
const DOUBLE = quotedLine('"');
const SINGLE = quotedLine("'");
const TRIPLE = quotedBlock('"""');

const NOT_IN_WORD = String.raw`(?<![\p{L}\p{N}_$])`;
const NUMBER = String.raw`${NOT_IN_WORD}\d\w*(?:\.\d\w*)?(?:(?<=[eE])[+\-]\d+)?`;
/** Any word that starts with a capital. */
const TYPE = String.raw`${NOT_IN_WORD}\p{Lu}[\p{L}\p{N}_$]*`;
/** Not after a single dot, where `event.type` names a member. */
const keywords = (words: string): string =>
  String.raw`${NOT_IN_WORD}(?<!(?<!\.)\.)(?:${words.replaceAll(' ', '|')})(?![\p{L}\p{N}_$])`;

const code = (comment: string, string: string, words: string): RegExp =>
  combine({ comment, string, number: NUMBER, keyword: keywords(words), name: TYPE });

const JAVASCRIPT_WORDS =
  'as async await break case catch class const continue debugger default delete do else export ' +
  'extends false finally for from function get if import in instanceof let new null of return set ' +
  'static super switch this throw true try typeof undefined var void while with yield';
const JAVASCRIPT_STRINGS = `${DOUBLE}|${SINGLE}|${quotedBlock('`')}`;

const PATTERNS: Readonly<Record<Language, RegExp>> = {
  json: combine({
    name: String.raw`"[^"\\\n]*(?:\\[^\n][^"\\\n]*)*"(?=\s*:)`,
    string: DOUBLE,
    number: `-?${NUMBER}`,
    keyword: keywords('true false null'),
  }),
  html: combine({
    comment: String.raw`<!--[\s\S]*?(?:-->|$)`,
    // What scripts and styles contain is not HTML.
    plain: String.raw`(?<=<(?:script|style)(?:\s[^<>]*)?>)[\s\S]+?(?=<\/(?:script|style)|$)`,
    tag: String.raw`<[\/!]?[a-zA-Z](?:"[^"]*(?:"|$)|'[^']*(?:'|$)|[^"'>])*(?:>|$)`,
  }),
  protobuf: code(
    SLASH_COMMENTS,
    `${DOUBLE}|${SINGLE}`,
    'bool bytes double enum extend extensions false fixed32 fixed64 float import int32 int64 map ' +
      'message oneof option optional package public repeated required reserved returns rpc service ' +
      'sfixed32 sfixed64 sint32 sint64 stream string syntax to true uint32 uint64 weak',
  ),
  graphql: code(
    HASH_COMMENTS,
    `${TRIPLE}|${DOUBLE}`,
    'directive enum extend false fragment implements input interface mutation null on query ' +
      'repeatable scalar schema subscription true type union',
  ),
  javascript: code(SLASH_COMMENTS, JAVASCRIPT_STRINGS, JAVASCRIPT_WORDS),
  typescript: code(
    SLASH_COMMENTS,
    JAVASCRIPT_STRINGS,
    `${JAVASCRIPT_WORDS} abstract any asserts bigint boolean declare enum implements infer ` +
      'interface is keyof module namespace never number object override private protected public ' +
      'readonly satisfies string symbol type unique unknown',
  ),
  java: code(
    SLASH_COMMENTS,
    `${TRIPLE}|${DOUBLE}|${SINGLE}`,
    'abstract assert boolean break byte case catch char class const continue default do double ' +
      'else enum extends false final finally float for goto if implements import instanceof int ' +
      'interface long native new null package permits private protected public record return ' +
      'sealed short static strictfp super switch synchronized this throw throws transient true ' +
      'try var void volatile while yield',
  ),
  kotlin: code(
    SLASH_COMMENTS,
    `${TRIPLE}|${DOUBLE}|${SINGLE}`,
    'abstract actual annotation as break by catch class companion const constructor continue ' +
      'crossinline data do else enum expect external false final finally for fun if import in ' +
      'infix init inline inner interface internal is lateinit noinline null object open operator ' +
      'out override package private protected public reified return sealed super suspend tailrec ' +
      'this throw true try typealias val value var vararg when where while',
  ),
  swift: code(
    SLASH_COMMENTS,
    `${TRIPLE}|${DOUBLE}`,
    'actor any as associatedtype async await break case catch class continue default defer ' +
      'deinit do else enum extension fallthrough false fileprivate final for func get guard if ' +
      'import in indirect init inout internal is lazy let mutating nil nonisolated open operator ' +
      'override private protocol public repeat required rethrows return self set some static ' +
      'struct subscript super switch throw throws true try typealias unowned var weak where while',
  ),
  go: code(
    SLASH_COMMENTS,
    `${DOUBLE}|${SINGLE}|\`[^\`]*(?:\`|$)`,
    'any bool break byte case chan complex128 complex64 const continue default defer else error ' +
      'fallthrough false float32 float64 for func go goto if import int int16 int32 int64 int8 ' +
      'interface iota map nil package range return rune select string struct switch true type ' +
      'uint uint16 uint32 uint64 uint8 uintptr var',
  ),
  python: code(
    HASH_COMMENTS,
    `(?:${NOT_IN_WORD}[rbfuRBFU]{1,2})?(?:${TRIPLE}|${quotedBlock("'''")}|${DOUBLE}|${SINGLE})`,
    'False None True and as assert async await break case class continue def del elif else ' +
      'except finally for from global if import in is lambda match nonlocal not or pass raise ' +
      'return self try while with yield',
  ),
};

/** The inside of one HTML tag. */
const TAG_PATTERN = combine({
  string: `"[^"]*(?:"|$)|'[^']*(?:'|$)|(?<==)[^\\s"'>]+`,
  name: String.raw`[a-zA-Z@:][\w:.@\-]*`,
});

const KINDS: readonly TokenKind[] = ['comment', 'string', 'number', 'keyword', 'name'];

function split(text: string, pattern: RegExp): readonly Token[] {
  const tokens: Token[] = [];
  let end = 0;
  for (const match of text.matchAll(pattern)) {
    if (match.index > end) tokens.push({ kind: 'plain', text: text.slice(end, match.index) });
    end = match.index + match[0].length;
    if (match.groups?.tag === undefined) {
      const kind = KINDS.find((name) => match.groups?.[name] !== undefined) ?? 'plain';
      tokens.push({ kind, text: match[0] });
    } else {
      tokens.push(...split(match[0], TAG_PATTERN));
    }
  }
  if (end < text.length) tokens.push({ kind: 'plain', text: text.slice(end) });
  return tokens;
}

/** The coloured parts of each line. Joined together, they are always exactly the text. */
export function highlight(text: string, language: Language): readonly (readonly Token[])[] {
  let line: Token[] = [];
  const lines = [line];
  for (const token of split(text, PATTERNS[language])) {
    for (const [index, part] of token.text.split('\n').entries()) {
      if (index > 0) {
        line = [];
        lines.push(line);
      }
      if (part !== '') line.push({ kind: token.kind, text: part });
    }
  }
  return lines;
}
