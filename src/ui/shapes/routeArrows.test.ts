import { describe, expect, test } from 'vitest';
import type { Arrow, DiagramNode, Outline, Point, Rect } from '../../domain/model/diagram';
import { nearestOnOutline } from './outline';
import { type Route, routeArrows } from './routeArrows';

type Shape = Rect & { readonly outline: Outline };

const rect = (x: number, y: number, width = 160, height = 80): Shape => ({
  x,
  y,
  width,
  height,
  outline: 'box',
});

/** Routes arrows written as "source-target", with an optional number to tell them apart. */
function route(shapes: Record<string, Shape>, ...ids: string[]): Record<string, Route> {
  const arrows = ids.map((id): Arrow => {
    const [source = '', target = ''] = id.split('-');
    return { id, source, target, label: '', line: 'solid', direction: 'oneWay' };
  });
  const nodes = Object.entries(shapes).map(([id, { outline, ...place }]): DiagramNode => {
    return { ...place, id, type: outline, label: '', attached: false, boundaryId: null };
  });
  return Object.fromEntries(
    routeArrows({ nodes, arrows }, new Map(nodes.map((node) => [node.id, node]))),
  );
}

const ends = (routes: Record<string, Route>, id: string): readonly [Point, Point] => {
  const [start, end, ...rest] = routes[id]?.points ?? [];
  if (!start || !end || rest.length > 0) throw new Error(`${id} is not one straight line`);
  return [start, end];
};

const distance = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);

function expectOnOutline(point: Point, shape: Shape): void {
  expect(distance(point, nearestOnOutline(shape.outline, shape, point))).toBeLessThan(0.01);
}

describe('one arrow', () => {
  const a = rect(0, 0);

  test('runs level between nodes that line up, with its label in the middle', () => {
    expect(route({ a, b: rect(400, 0) }, 'a-b')['a-b']).toEqual({
      points: [
        { x: 160, y: 40 },
        { x: 400, y: 40 },
      ],
      labelAt: { x: 280, y: 40 },
    });
  });

  test('points from one centre to the other', () => {
    const [start, end] = ends(route({ a, b: rect(400, 200) }, 'a-b'), 'a-b');
    expect(start).toEqual({ x: 160, y: 80 });
    expect(end).toEqual({ x: 400, y: 200 });
  });

  test.each(['box', 'round', 'cloud'] as const)(
    'ends on the outline of a %s from all around',
    (outline) => {
      const middle: Shape = { ...rect(-90, -55, 180, 110), outline };
      for (let degrees = 0; degrees < 360; degrees += 5) {
        const angle = (degrees * Math.PI) / 180;
        const other = rect(600 * Math.cos(angle) - 80, 600 * Math.sin(angle) - 40);
        const [start, end] = ends(route({ middle, other }, 'middle-other'), 'middle-other');
        expectOnOutline(start, middle);
        expectOnOutline(end, other);
        // Together they are as far apart as the gap, so neither is on the far side of its shape.
        expect(distance(start, end)).toBeLessThan(600);
        expect(start.x * Math.cos(angle) + start.y * Math.sin(angle)).toBeGreaterThan(0);
      }
    },
  );

  test('takes the short way between a node and the boundary around it', () => {
    const shapes = { inner: rect(200, 60), outer: rect(0, 0, 400, 200) };
    const routes = route(shapes, 'inner-outer');
    expect(ends(routes, 'inner-outer')).toEqual([
      { x: 360, y: 100 },
      { x: 400, y: 100 },
    ]);
    expect(ends(route(shapes, 'outer-inner'), 'outer-inner')).toEqual([
      { x: 400, y: 100 },
      { x: 360, y: 100 },
    ]);
  });

  test('has a place also when nodes overlap or share their centre', () => {
    for (const b of [rect(20, 20), rect(0, 0), rect(-40, -20, 240, 120)]) {
      for (const { x, y } of ends(route({ a, b }, 'a-b'), 'a-b')) {
        expect(Number.isFinite(x) && Number.isFinite(y)).toBe(true);
      }
    }
  });

  test('is skipped when a node is missing', () => {
    expect(route({ a }, 'a-b')).toEqual({});
  });
});

describe('several arrows', () => {
  const a = rect(0, 0);

  test('between the same two nodes run side by side, in both directions', () => {
    for (const b of [rect(400, 0), rect(400, 150), rect(-400, -150), rect(100, 400)]) {
      const routes = route({ a, b }, 'a-b-1', 'b-a-2', 'a-b-3');
      const [[start, end], [last, first], [third]] = [
        ends(routes, 'a-b-1'),
        ends(routes, 'b-a-2'),
        ends(routes, 'a-b-3'),
      ];
      const length = distance(start, end);
      const aside = (point: Point): number =>
        ((point.x - start.x) * (end.y - start.y) - (point.y - start.y) * (end.x - start.x)) /
        length;
      expect(Math.abs(aside(first))).toBeCloseTo(20, 6);
      expect(aside(last)).toBeCloseTo(aside(first), 6);
      expect(aside(third)).toBeCloseTo(2 * aside(first), 6);
      for (const point of [start, first, third]) expectOnOutline(point, a);
    }
  });

  test('move closer together to all meet a small node', () => {
    const small: Shape = { ...rect(400, 200, 40, 40), outline: 'cloud' };
    const ids = Array.from({ length: 8 }, (_, index) => `a-small-${index}`);
    const routes = route({ a, small }, ...ids);
    for (const id of ids) {
      const [start, end] = ends(routes, id);
      expectOnOutline(start, a);
      expectOnOutline(end, small);
    }
    expect(new Set(ids.map((id) => ends(routes, id)[1].x)).size).toBe(8);
  });

  test('to different nodes leave at different places', () => {
    const shapes = { a, b: rect(500, -200), c: rect(500, 0), d: rect(500, 200) };
    const routes = route(shapes, 'a-b', 'a-c', 'a-d');
    const starts = ['a-b', 'a-c', 'a-d'].map((id) => ends(routes, id)[0].y);
    expect(starts).toEqual([...new Set(starts)].sort((x, y) => x - y));
  });
});
