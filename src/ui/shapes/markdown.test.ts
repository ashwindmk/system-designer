import { describe, expect, test } from 'vitest';
import { readMarkdown, type Span } from './markdown';

const marksOf = ({ bold, italic, struck, code }: Span): string =>
  [bold && 'b', italic && 'i', struck && 's', code && 'c'].filter(Boolean).join('');
const spansOf = (source: string): readonly (readonly string[])[] =>
  readMarkdown(source).flatMap(({ spans }) => spans.map((span) => [span.text, marksOf(span)]));
const wordsOf = (source: string): string =>
  readMarkdown(source)
    .map(({ spans }) => spans.map(({ text }) => text).join(''))
    .join('\n');

describe('markdown', () => {
  test('marks can be inside each other', () => {
    expect(spansOf('a **b *c* ~~d `e`~~**')).toEqual([
      ['a ', ''],
      ['b ', 'b'],
      ['c', 'bi'],
      [' ', 'b'],
      ['d ', 'bs'],
      ['e', 'bsc'],
    ]);
    expect(spansOf('## a *b*')).toEqual([
      ['a ', ''],
      ['b', 'i'],
    ]);
  });

  test.each(['2 * 3 * 4', 'snake_case_name', '#tag', '#', '5 ~ 6', '&amp; &lt;', 'a\nb'])(
    'has no effect on "%s"',
    (source) => {
      expect(spansOf(source)).toEqual([[source, '']]);
      expect(readMarkdown(source)[0]?.heading).toBeNull();
    },
  );

  test.each([
    '[docs](https://example.com/a_b_c)',
    'https://example.com/a_b_c',
    '![logo](logo.png)',
    '<b onclick="x()">hi</b>',
    '<script>alert(1)</script>',
    '> quote **a**',
    '```js\nlet a = 1;\n```',
    '| a | b |\n|---|---|\n| 1 | 2 |',
    'Title\n---',
    'Title\n===',
    '[a]: https://example.com',
  ])('shows "%s" as typed', (source) => {
    expect(wordsOf(source)).toBe(source);
    expect(spansOf(source).every(([, marks]) => marks === '')).toBe(true);
  });

  test('a task list keeps its boxes as typed', () => {
    expect(wordsOf('- [ ] a\n- [x] b')).toBe('[ ] a\n[x] b');
  });

  test('empty lines make a gap', () => {
    const gaps = readMarkdown('# a\nb\n\nc\n\n\n\n- d\n- e\n\nf').map(({ gap }) => gap);
    expect(gaps).toEqual([false, false, true, true, false, true]);
  });

  test('lists have levels, numbers and paragraphs', () => {
    const blocks = readMarkdown('- a\n  1. b\n  2. c\n\n     d\n- e\n\n9. f\n10. g');
    expect(blocks.map(({ marker, lists }) => [marker, lists])).toEqual([
      ['•', ['•']],
      ['1.', ['•', '2.']],
      ['2.', ['•', '2.']],
      [null, ['•', '2.']],
      ['•', ['•']],
      ['9.', ['10.']],
      ['10.', ['10.']],
    ]);
    const groups = blocks.map(({ group }) => group);
    expect(new Set(groups.slice(0, 5)).size).toBe(1);
    expect(groups[5]).not.toBe(groups[0]);
  });

  test('an item shows its marker before it has words, or when it starts with a list', () => {
    expect(readMarkdown('-').map(({ marker }) => marker)).toEqual(['•']);
    expect(readMarkdown('- - a').map(({ marker }) => marker)).toEqual(['•', '•']);
  });
});
