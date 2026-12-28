import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test } from 'vitest';
import { addNode } from '../../domain/edit/nodes';
import { type Arrow, EMPTY_CONTENT } from '../../domain/model/diagram';
import { NODE_TYPES } from '../../domain/model/nodeTypes';
import { ArrowShape } from './ArrowShape';
import { iconLabel, searchIcons } from './iconSet';
import { NodeShape } from './NodeShape';
import { DARK_PALETTE, LIGHT_PALETTE } from './palette';
import type { Route } from './routeArrows';
import { type MeasureText, wrapText } from './text';

const measure: MeasureText = (text) => [...text].length * 10;
const ROUTE: Route = {
  points: [
    { x: 0, y: 0 },
    { x: 200, y: 0 },
  ],
  labelAt: { x: 100, y: 0 },
};

describe('text wrapping', () => {
  test('breaks between words', () => {
    expect(wrapText('order service api', 130, 3, measure)).toEqual({
      lines: ['order service', 'api'],
      truncated: false,
    });
  });

  test('breaks a word that is wider than the line', () => {
    expect(wrapText('abcdefgh', 30, 3, measure).lines).toEqual(['abc', 'def', 'gh']);
  });

  test('ends with an ellipsis when there are too many lines', () => {
    expect(wrapText('one two three', 50, 2, measure)).toEqual({
      lines: ['one', 'two…'],
      truncated: true,
    });
  });

  test('handles empty text, emoji and widths below one character', () => {
    expect(wrapText('  ', 50, 2, measure).lines).toEqual([]);
    expect(wrapText('😀😀', 10, 2, measure).lines).toEqual(['😀', '😀']);
    expect(wrapText('abc', 5, 9, measure).lines).toEqual(['a', 'b', 'c']);
  });
});

describe('icon search', () => {
  test('finds icons by name or related word, in any case', () => {
    expect(searchIcons('PAYMENT')).toEqual(expect.arrayContaining(['creditCard', 'banknote']));
    expect(searchIcons('credit card')).toEqual(['creditCard']);
  });

  test('lists everything for no query and nothing for an unknown word', () => {
    expect(searchIcons(' ').length).toBeGreaterThanOrEqual(100);
    expect(searchIcons('qwerty')).toEqual([]);
  });

  test('names icons in plain words', () => {
    expect(iconLabel('creditCard')).toBe('Credit card');
    expect(iconLabel('user')).toBe('User');
  });
});

describe('shapes', () => {
  test.each(NODE_TYPES)('%s draws its label in both palettes', (type) => {
    const [node] = addNode(EMPTY_CONTENT, { id: 'a', type, at: { x: 0, y: 0 } }).nodes;
    if (!node) throw new Error('No node');
    for (const palette of [LIGHT_PALETTE, DARK_PALETTE]) {
      const markup = renderToStaticMarkup(
        <NodeShape node={{ ...node, label: 'API' }} palette={palette} measure={measure} />,
      );
      expect(markup).toContain('API');
      expect(markup).toContain(palette.text);
      expect(markup.includes('<svg')).toBe(!['text', 'table', 'json'].includes(type));
    }
  });

  const drawArrow = (line: Arrow['line'], direction: Arrow['direction'], label = ''): string =>
    renderToStaticMarkup(
      <ArrowShape
        label={label}
        line={line}
        direction={direction}
        route={ROUTE}
        palette={LIGHT_PALETTE}
        measure={measure}
      />,
    );

  test('arrows show line style, direction and label', () => {
    expect(drawArrow('solid', 'oneWay')).not.toContain('stroke-dasharray');
    expect(drawArrow('dashed', 'oneWay')).toContain('stroke-dasharray');
    expect(drawArrow('solid', 'oneWay').match(/Z"/g)).toHaveLength(1);
    expect(drawArrow('solid', 'twoWay').match(/Z"/g)).toHaveLength(2);
    expect(drawArrow('solid', 'oneWay')).not.toContain('<text');
    expect(drawArrow('solid', 'oneWay', 'HTTP')).toContain('HTTP');
  });

  test('a shortened label keeps its full text as a tooltip', () => {
    expect(drawArrow('solid', 'oneWay', 'x'.repeat(60))).toContain(`<title>${'x'.repeat(60)}`);
  });
});
