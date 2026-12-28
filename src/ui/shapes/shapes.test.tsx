import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test } from 'vitest';
import type { Arrow, Rect } from '../../domain/model/diagram';
import { NODE_TYPE_SPECS, NODE_TYPES } from '../../domain/model/nodeTypes';
import { ArrowShape } from './ArrowShape';
import { NodeShape } from './NodeShape';
import { DARK_PALETTE, LIGHT_PALETTE } from './palette';
import { pairOffset, routeArrow } from './routeArrow';
import { type MeasureText, wrapText } from './text';

const measure: MeasureText = (text) => [...text].length * 10;
const rect = (x: number, y: number): Rect => ({ x, y, width: 100, height: 60 });

const onEdge = (point: { x: number; y: number } | undefined, box: Rect): boolean => {
  if (!point) return false;
  const withinX = point.x >= box.x && point.x <= box.x + box.width;
  const withinY = point.y >= box.y && point.y <= box.y + box.height;
  const atSide = point.x === box.x || point.x === box.x + box.width;
  const atTop = point.y === box.y || point.y === box.y + box.height;
  return withinX && withinY && (atSide || atTop);
};

describe('arrow routes', () => {
  const source = rect(0, 0);
  test.each([
    ['right', rect(300, 0)],
    ['left', rect(-300, 0)],
    ['below', rect(0, 300)],
    ['above', rect(0, -300)],
    ['right and down', rect(300, 100)],
    ['left and up', rect(-300, -100)],
    ['mostly down', rect(100, 300)],
  ])('to a node %s end on both edges and never run diagonally', (_case, target) => {
    for (const offset of [0, 10, -10]) {
      const { points } = routeArrow(source, target, offset);
      expect(onEdge(points[0], source)).toBe(true);
      expect(onEdge(points.at(-1), target)).toBe(true);
      points.slice(1).forEach((point, index) => {
        const previous = points[index];
        expect(point.x === previous?.x || point.y === previous?.y).toBe(true);
      });
    }
  });

  test('are straight when the nodes line up', () => {
    expect(routeArrow(source, rect(300, 0), 0)).toEqual({
      points: [
        { x: 100, y: 30 },
        { x: 300, y: 30 },
      ],
      labelAt: { x: 200, y: 30 },
    });
  });

  test('opposite arrows run side by side; a single arrow is centred', () => {
    const arrow = (from: string, to: string): Arrow => ({
      id: from + to,
      source: from,
      target: to,
      label: '',
      line: 'solid',
      direction: 'oneWay',
    });
    const ab = arrow('a', 'b');
    const ba = arrow('b', 'a');
    expect(pairOffset(ab, [ab])).toBe(0);
    expect(pairOffset(ab, [ab, ba])).toBe(-pairOffset(ba, [ab, ba]));
    expect(pairOffset(ab, [ab, ba])).not.toBe(0);
  });
});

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

describe('shapes', () => {
  test.each(NODE_TYPES)('%s draws its label in both palettes', (type) => {
    for (const palette of [LIGHT_PALETTE, DARK_PALETTE]) {
      const markup = renderToStaticMarkup(
        <NodeShape
          type={type}
          label="API"
          {...NODE_TYPE_SPECS[type].size}
          palette={palette}
          measure={measure}
        />,
      );
      expect(markup).toContain('API');
      expect(markup).toContain(palette.text);
      expect(markup.includes('<svg')).toBe(type !== 'text');
    }
  });

  const drawArrow = (line: Arrow['line'], direction: Arrow['direction'], label = ''): string =>
    renderToStaticMarkup(
      <ArrowShape
        label={label}
        line={line}
        direction={direction}
        route={routeArrow(rect(0, 0), rect(300, 0), 0)}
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
