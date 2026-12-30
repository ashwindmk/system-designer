const isPunctuation = (character: string): boolean => /[!-/:-@[-`{-~]/.test(character);
const isLetter = (character: string): boolean => /[\p{L}\p{N}]/u.test(character);

/** Whether the character at `at` could be read as markdown within a line. */
function hasMeaning(text: string, at: number): boolean {
  const character = text.charAt(at);
  const next = text.charAt(at + 1);
  switch (character) {
    case '\\':
      return isPunctuation(next);
    case '_':
      return !(isLetter(text.charAt(at - 1)) && isLetter(next));
    case '<':
      return /[a-z/!?]/i.test(next);
    case '[':
      return /\]\(|^\[[^\]]*\]:/.test(text);
    default:
      // One star, tilde or backtick means nothing.
      return text.indexOf(character) !== text.lastIndexOf(character);
  }
}

function escapeInline(text: string): string {
  const escaped = text.replace(/[\\_<[*~`]/g, (character, at: number) =>
    hasMeaning(text, at) ? `\\${character}` : character,
  );
  // An address is shown with its backslashes, so one that got some is kept from being an address.
  return escaped === text
    ? text
    : escaped.replace(/:(?=\/\/)|(?<=www)\.|@/gi, (character) => `\\${character}`);
}

const LINE_START = /^(?:(?=#{1,6}(?:\s|$)|[-+*](?:\s|$)|>|[`~]{3})|(\d{1,9})(?=[.)](?:\s|$)))/;

/** Markdown that shows one paragraph of plain text as it is, as a heading unless `level` is 0. */
export function textAsMarkdown(text: string, level: number): string {
  const line = text.trim().replace(/\s+/g, ' ');
  if (line === '') return '';
  const escaped = escapeInline(line);
  if (level === 0) return escaped.replace(LINE_START, (_start, number = '') => `${number}\\`);
  // Markdown ignores these at the end of a heading.
  return `${'#'.repeat(level)} ${escaped.replace(/(^|\s)(?=#+$)/, '$1\\')}`;
}
