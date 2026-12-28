import { MAX_JSON_LENGTH } from '../model/diagram';

export interface FormattedJson {
  readonly text: string;
  /** Why the text is not valid JSON, or null when it is. */
  readonly problem: string | null;
}

/** Strings, brackets and separators, and everything else, such as numbers. */
const TOKENS = /"(?:[^"\\]|\\.)*"|[{}[\],:]|[^\s{}[\],:"]+/g;

/**
 * Indents valid JSON by changing only the space between its parts. Parsing and writing it again
 * would be shorter, but silently changes long numbers, `1.0` and repeated keys.
 */
function indent(text: string): string {
  const tokens = text.match(TOKENS) ?? [];
  let result = '';
  let depth = 0;
  const startLine = (): void => {
    result += `\n${'  '.repeat(depth)}`;
  };
  tokens.forEach((token, index) => {
    const previous = tokens[index - 1];
    if (token === '}' || token === ']') {
      depth--;
      if (previous !== '{' && previous !== '[') startLine();
    } else if (previous === '{' || previous === '[' || previous === ',') {
      startLine();
    }
    result += token === ':' ? ': ' : token;
    if (token === '{' || token === '[') depth++;
  });
  return result;
}

/** Tidies valid JSON. Anything else is returned exactly as given, with the reason. */
export function formatJson(text: string): FormattedJson {
  if (text.trim() === '') return { text, problem: null };
  try {
    JSON.parse(text);
  } catch (error) {
    return { text, problem: error instanceof Error ? error.message : String(error) };
  }
  const indented = indent(text);
  return { text: indented.length <= MAX_JSON_LENGTH ? indented : text, problem: null };
}
