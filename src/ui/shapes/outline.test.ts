import { describe, expect, test } from 'vitest';
import { connect } from '../../domain/edit/arrows';
import { addNode } from '../../domain/edit/nodes';
import { type DiagramContent, EMPTY_CONTENT } from '../../domain/model/diagram';
import { cloudPath, isWithin, LABEL_SHARE, meetOutline, nearestOnOutline } from './outline';
import { routeDiagram } from './routeDiagram';

const RECT = { x: 100, y: 50, width: 400, height: 200 };
const SHARES = Array.from({ length: 19 }, (_, index) => (index + 1) / 20);

/** Where straight lines from all four sides, `share` of the way along, meet the outline. */
const meetings = (outline: 'round' | 'cloud', share: number) => {
  const { x, y, width, height } = RECT;
  const [across, down] = [x + share * width, y + share * height];
  return {
    left: meetOutline(outline, RECT, { x, y: down }, true),
    right: meetOutline(outline, RECT, { x: x + width, y: down }, true),
    top: meetOutline(outline, RECT, { x: across, y }, false),
    bottom: meetOutline(outline, RECT, { x: across, y: y + height }, false),
  };
};

describe('outlines', () => {
  test('a box is met at its rectangle', () => {
    expect(meetOutline('box', RECT, { x: 100, y: 70 }, true)).toEqual({ x: 100, y: 70 });
  });

  test.each(SHARES)('a round shape is met on its ellipse, %d along each side', (share) => {
    for (const { x, y } of Object.values(meetings('round', share))) {
      expect(((x - 300) / 200) ** 2 + ((y - 150) / 100) ** 2).toBeCloseTo(1, 6);
    }
  });

  test.each(SHARES)('a cloud is met from every side, %d along it', (share) => {
    const { left, right, top, bottom } = meetings('cloud', share);
    expect(left.x).toBeGreaterThanOrEqual(100 - 1e-9);
    expect(right.x).toBeLessThanOrEqual(500 + 1e-9);
    expect(top.y).toBeGreaterThanOrEqual(50 - 1e-9);
    expect(bottom.y).toBeLessThanOrEqual(250 + 1e-9);
    expect(left.x).toBeLessThan(right.x);
    expect(top.y).toBeLessThan(bottom.y);
  });

  test('a cloud fills its rectangle on all four sides', () => {
    const all = Array.from({ length: 999 }, (_, i) => meetings('cloud', (i + 1) / 1000));
    expect(Math.min(...all.map(({ left }) => left.x))).toBeCloseTo(100, 0);
    expect(Math.max(...all.map(({ right }) => right.x))).toBeCloseTo(500, 0);
    expect(Math.min(...all.map(({ top }) => top.y))).toBeCloseTo(50, 0);
    expect(Math.max(...all.map(({ bottom }) => bottom.y))).toBeCloseTo(250, 0);
  });

  test.each(['box', 'round', 'cloud'] as const)('the nearest point lies on a %s', (type) => {
    for (const share of SHARES) {
      // Points on a line across the shape, starting and ending outside.
      const from = { x: 50 + share * 500, y: 20 + share * 260 };
      const at = nearestOnOutline(type, RECT, from);
      const again = nearestOnOutline(type, RECT, at);
      expect(Math.hypot(again.x - at.x, again.y - at.y)).toBeLessThan(0.1);
      const outward = { x: 300 + (at.x - 300) * 1.02, y: 150 + (at.y - 150) * 1.02 };
      const inward = { x: 300 + (at.x - 300) * 0.9, y: 150 + (at.y - 150) * 0.9 };
      expect(isWithin(type, RECT, outward)).toBe(false);
      expect(isWithin(type, RECT, inward)).toBe(true);
    }
  });

  test('the corner of its rectangle is outside a round shape', () => {
    expect(isWithin('box', RECT, { x: 105, y: 55 })).toBe(true);
    expect(isWithin('round', RECT, { x: 105, y: 55 })).toBe(false);
    expect(isWithin('cloud', RECT, { x: 105, y: 55 })).toBe(false);
  });

  test('the drawn cloud has no gaps at any size', () => {
    for (const size of [80, 10_000]) {
      const path = cloudPath({ width: size, height: size / 2 });
      expect(path.match(/A/g)).toHaveLength(7);
      expect(path).not.toContain('NaN');
      const start = /^M([^A]+)/.exec(path)?.[1];
      expect(path.endsWith(`${start}Z`)).toBe(true);
    }
  });

  test.each(['round', 'cloud'] as const)('a label within its share stays inside a %s', (type) => {
    const { width, height } = LABEL_SHARE[type];
    for (const across of [0.5 - width / 2, 0.5 + width / 2]) {
      const { top, bottom } = meetings(type, across);
      expect(top.y).toBeLessThanOrEqual(150 - height * 100 + 1);
      expect(bottom.y).toBeGreaterThanOrEqual(150 + height * 100 - 1);
    }
  });

  test('arrows are lengthened to round shapes only', () => {
    const nodes = [
      { id: 'a', type: 'round', at: { x: 0, y: 0 } } as const,
      { id: 'b', type: 'service', at: { x: 400, y: 200 } } as const,
      { id: 'c', type: 'service', at: { x: 400, y: -200 } } as const,
    ].reduce<DiagramContent>(addNode, EMPTY_CONTENT);
    const content = [
      { id: 'ab', source: 'a', target: 'b' },
      { id: 'ac', source: 'a', target: 'c' },
    ].reduce(connect, nodes);
    const routes = routeDiagram(content, new Map(content.nodes.map((node) => [node.id, node])));
    for (const id of ['ab', 'ac']) {
      const points = routes.get(id)?.points ?? [];
      const [start, end] = [points[0] ?? { x: 0, y: 0 }, points.at(-1)];
      expect((start.x / 80) ** 2 + (start.y / 40) ** 2).toBeCloseTo(1, 6);
      expect(start.y).not.toBe(0);
      expect(end?.x).toBe(320);
    }
  });
});
