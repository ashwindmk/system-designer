import { describe, expect, test } from 'vitest';
import type { Arrow, Point, Rect } from '../../domain/model/diagram';
import { type Route, routeArrows } from './routeArrows';

const rect = (x: number, y: number, width = 160, height = 80): Rect => ({ x, y, width, height });

const arrow = (source: string, target: string): Arrow => ({
  id: `${source}-${target}`,
  source,
  target,
  label: '',
  line: 'solid',
  direction: 'oneWay',
});

/** Routes arrows written as "source-target". */
function route(nodes: Record<string, Rect>, ...ids: string[]): Record<string, Route> {
  const arrows = ids.map((id) => {
    const [source = '', target = ''] = id.split('-');
    return arrow(source, target);
  });
  return Object.fromEntries(routeArrows(new Map(Object.entries(nodes)), arrows));
}

interface Box {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

const segments = ({ points }: Route): Box[] =>
  points.slice(1).map((to, index) => {
    const from = points[index] ?? to;
    return {
      left: Math.min(from.x, to.x),
      right: Math.max(from.x, to.x),
      top: Math.min(from.y, to.y),
      bottom: Math.max(from.y, to.y),
    };
  });

/** True when two routes share any point: they cross, touch or run on top of each other. */
const meet = (a: Route, b: Route): boolean =>
  segments(a).some((s) =>
    segments(b).some(
      (t) => s.left <= t.right && t.left <= s.right && s.top <= t.bottom && t.top <= s.bottom,
    ),
  );

function expectApart(routes: Record<string, Route>): void {
  const entries = Object.entries(routes);
  entries.forEach(([nameA, a], index) => {
    for (const [nameB, b] of entries.slice(index + 1)) {
      expect(meet(a, b), `${nameA} meets ${nameB}`).toBe(false);
    }
  });
}

const isOnEdge = (point: Point | undefined, box: Rect): boolean => {
  if (!point) return false;
  const right = box.x + box.width;
  const bottom = box.y + box.height;
  const isInside = point.x >= box.x && point.x <= right && point.y >= box.y && point.y <= bottom;
  const isAtSide = point.x === box.x || point.x === right;
  return isInside && (isAtSide || point.y === box.y || point.y === bottom);
};

describe('one arrow', () => {
  const a = rect(0, 0);
  test.each([
    ['right', rect(400, 0)],
    ['left', rect(-400, 0)],
    ['below', rect(0, 300)],
    ['above', rect(0, -300)],
    ['right and down', rect(400, 100)],
    ['left and up', rect(-400, -100)],
    ['mostly down', rect(100, 300)],
  ])('to a node %s ends on both edges and never runs diagonally', (_case, b) => {
    const points = route({ a, b }, 'a-b')['a-b']?.points ?? [];
    expect(isOnEdge(points[0], a)).toBe(true);
    expect(isOnEdge(points.at(-1), b)).toBe(true);
    points.slice(1).forEach((point, index) => {
      const previous = points[index];
      expect(point.x === previous?.x || point.y === previous?.y).toBe(true);
    });
  });

  test('is straight and centred when the nodes line up', () => {
    expect(route({ a, b: rect(400, 0) }, 'a-b')['a-b']).toEqual({
      points: [
        { x: 160, y: 40 },
        { x: 400, y: 40 },
      ],
      labelAt: { x: 280, y: 40 },
    });
  });

  test('is skipped when a node is missing', () => {
    expect(route({ a }, 'a-b')).toEqual({});
  });
});

describe('several arrows', () => {
  const api = rect(0, 0);

  test('leaving one side never share a line', () => {
    const nodes = {
      api,
      db: rect(500, -300),
      cache: rect(500, -110),
      queue: rect(500, 110),
      mail: rect(500, 300),
    };
    expectApart(route(nodes, 'api-db', 'api-cache', 'api-queue', 'api-mail'));
  });

  test('arriving at one side never share a line', () => {
    const nodes = {
      api,
      web: rect(-500, -200),
      app: rect(-500, 0),
      job: rect(-500, 200),
    };
    expectApart(route(nodes, 'web-api', 'app-api', 'job-api'));
  });

  test('leaving the bottom never share a line', () => {
    const nodes = { api, a: rect(-300, 400), b: rect(0, 400), c: rect(300, 400) };
    expectApart(route(nodes, 'api-a', 'api-b', 'api-c'));
  });

  test('running both ways between two nodes stay parallel, lined up or not', () => {
    for (const other of [rect(400, 0), rect(400, 150), rect(-400, -150), rect(100, 400)]) {
      expectApart(route({ api, other }, 'api-other', 'other-api'));
    }
  });

  test('an aligned node stays connected by a straight arrow despite its neighbours', () => {
    const nodes = { api, db: rect(500, -110), cache: rect(500, 0) };
    const routes = route(nodes, 'api-db', 'api-cache');
    expect(routes['api-cache']?.points).toHaveLength(2);
    expectApart(routes);
  });

  test('a two-way pair stays straight next to a third arrow', () => {
    const nodes = { api, mail: rect(500, 0), files: rect(500, -300) };
    const routes = route(nodes, 'api-mail', 'mail-api', 'api-files');
    expect(routes['api-mail']?.points).toHaveLength(2);
    expect(routes['mail-api']?.points).toHaveLength(2);
    expectApart(routes);
  });

  test('all fit on a small side, and turn between the nodes even in a narrow gap', () => {
    const names = Array.from({ length: 12 }, (_, index) => `n${index}`);
    const targets = names.map((name, index) => [name, rect(200, index * 100 - 550)] as const);
    const nodes = { api, ...Object.fromEntries(targets) };
    const routes = route(nodes, ...names.map((name) => `api-${name}`));
    const horizontal = Object.values(routes).filter(({ points }) => points[0]?.x === 160);
    expect(horizontal.length).toBeGreaterThan(1);
    const starts = horizontal.map(({ points }) => points[0]?.y ?? Number.NaN);
    expect(new Set(starts).size).toBe(starts.length);
    for (const start of starts) {
      expect(start).toBeGreaterThan(0);
      expect(start).toBeLessThan(80);
    }
    for (const { points } of horizontal) {
      for (const { x } of points.slice(1, -1)) {
        expect(x).toBeGreaterThan(160);
        expect(x).toBeLessThan(200);
      }
    }
  });
});
