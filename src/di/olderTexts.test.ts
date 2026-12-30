import { describe, expect, test } from 'vitest';
import { textAsMarkdown } from '../data/textAsMarkdown';
import { readMarkdown } from '../ui/shapes/markdown';

/** Checks that the converted text shows the same words, without any marks. */
function expectSame(text: string, level: number): void {
  const source = textAsMarkdown(text, level);
  const blocks = readMarkdown(source);
  const shown = blocks.flatMap(({ spans }) => spans.map((span) => span.text)).join('');
  const note = JSON.stringify({ text, source });
  expect(shown, note).toBe(text);
  expect(blocks, note).toHaveLength(1);
  expect(blocks[0], note).toMatchObject({ heading: level || null, marker: null });
  const isPlain = blocks[0]?.spans.every(
    ({ bold, italic, struck, code }) => !(bold || italic || struck || code),
  );
  expect(isPlain, note).toBe(true);
}

/** The same numbers on every run. */
function createRandom(): (below: number) => number {
  let state = 1;
  return (below) => {
    state = (state * 48_271) % 2_147_483_647;
    return state % below;
  };
}

describe('texts from before markdown', () => {
  test.each([
    'Orders',
    '~5 ms, p99 < 200 ms',
    'user_id [optional]',
    'https://example.com/a_b',
    '10 * 2',
    'C:\\temp',
  ])('"%s" needs no backslashes', (text) => {
    expect(textAsMarkdown(text, 0)).toBe(text);
  });

  test('were one paragraph, however they were typed', () => {
    expect(textAsMarkdown(' a \n\n b ', 2)).toBe('## a b');
    expect(textAsMarkdown('  ', 1)).toBe('');
  });

  test('show the same words after the change', () => {
    const parts = [
      ...'*_`~[]()<>#-+=|\\!:.&@"1a',
      ...[
        ' ',
        ' ',
        '**',
        '~~',
        '```',
        '](',
        '://',
        'www.',
        'http://a.co/',
        'b@c.de',
        '&amp;',
        '# ',
      ],
      ...['1. ', '- ', '<b>', '---', 'word', 'é'],
    ];
    const random = createRandom();
    for (let round = 0; round < 20_000; round += 1) {
      const length = 1 + random(9);
      const text = Array.from({ length }, () => parts[random(parts.length)]).join('');
      const line = text.trim().replace(/\s+/g, ' ');
      if (line !== '') expectSame(line, random(6));
    }
  });
});
