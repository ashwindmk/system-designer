import {
  type DiagramNode,
  type Outline,
  outlineChoice,
  type Point,
  type Rect,
} from '../../domain/model/diagram';
import type { Size } from '../../domain/model/nodeTypes';

/** In a unit square that is stretched to the size of the shape, which turns it into an ellipse. */
interface Circle {
  readonly x: number;
  readonly y: number;
  readonly r: number;
}

/** Clockwise from the left. Neighbours overlap, and together they touch all four sides. */
const CLOUD: readonly Circle[] = [
  { x: 0.18, y: 0.56, r: 0.18 },
  { x: 0.32, y: 0.32, r: 0.23 },
  { x: 0.61, y: 0.28, r: 0.28 },
  { x: 0.82, y: 0.53, r: 0.18 },
  { x: 0.68, y: 0.76, r: 0.22 },
  { x: 0.46, y: 0.79, r: 0.21 },
  { x: 0.26, y: 0.76, r: 0.19 },
];

/** Share of the width and height that a centred label may use without crossing the outline. */
export const LABEL_SHARE: Readonly<Record<Outline, Size>> = {
  box: { width: 1, height: 1 },
  round: { width: 0.72, height: 0.68 },
  cloud: { width: 0.7, height: 0.6 },
};

export const outlineOf = (node: DiagramNode): Outline => outlineChoice(node) ?? 'box';

/** Where two overlapping circles cross, on the side away from the middle of the shape. */
function outerCrossing(a: Circle, b: Circle): Point {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const distance = Math.hypot(dx, dy);
  const along = (distance ** 2 + a.r ** 2 - b.r ** 2) / (2 * distance);
  const aside = Math.sqrt(a.r ** 2 - along ** 2);
  const [ux, uy] = [dx / distance, dy / distance];
  // The circles run clockwise, so the outside is always on the left of the way to the next one.
  return { x: a.x + along * ux + aside * uy, y: a.y + along * uy - aside * ux };
}

/** Part of a circle, clockwise from the angle `from`. */
interface Arc {
  readonly circle: Circle;
  readonly from: number;
  readonly sweep: number;
}

const FULL_TURN = 2 * Math.PI;

const pointAt = ({ circle, from, sweep }: Arc, share: number): Point => ({
  x: circle.x + circle.r * Math.cos(from + share * sweep),
  y: circle.y + circle.r * Math.sin(from + share * sweep),
});

const CLOUD_ARCS: readonly Arc[] = CLOUD.map((circle, index) => {
  const previous = CLOUD.at(index - 1) ?? circle;
  const next = CLOUD[(index + 1) % CLOUD.length] ?? circle;
  const angleOf = ({ x, y }: Point): number => Math.atan2(y - circle.y, x - circle.x);
  const from = angleOf(outerCrossing(previous, circle));
  const to = angleOf(outerCrossing(circle, next));
  return { circle, from, sweep: (to - from + FULL_TURN) % FULL_TURN };
});

const ARCS: Readonly<Record<Exclude<Outline, 'box'>, readonly Arc[]>> = {
  round: [{ circle: { x: 0.5, y: 0.5, r: 0.5 }, from: 0, sweep: FULL_TURN }],
  cloud: CLOUD_ARCS,
};

/** The outline of a cloud with its corner at the origin. */
export function cloudPath({ width, height }: Size): string {
  const place = ({ x, y }: Point): string => `${(x * width).toFixed(2)} ${(y * height).toFixed(2)}`;
  const arcs = CLOUD_ARCS.map((arc) => {
    const radii = place({ x: arc.circle.r, y: arc.circle.r });
    return `A${radii} 0 ${arc.sweep > Math.PI ? 1 : 0} 1 ${place(pointAt(arc, 1))}`;
  });
  const [first] = CLOUD_ARCS;
  return first ? `M${place(pointAt(first, 0))}${arcs.join('')}Z` : '';
}

/**
 * Where a line meets the outline when it enters the rectangle at `from` and runs straight on,
 * horizontally or vertically.
 */
export function meetOutline(
  outline: Outline,
  rect: Rect,
  from: Point,
  isHorizontal: boolean,
): Point {
  if (outline === 'box') return from;
  const across = (from.x - rect.x) / rect.width;
  const down = (from.y - rect.y) / rect.height;
  const [main, cross] = isHorizontal ? [across, down] : [down, across];
  const hits = ARCS[outline].flatMap(({ circle: { x, y, r } }) => {
    const [centre, offset] = isHorizontal ? [x, cross - y] : [y, cross - x];
    const half = Math.sqrt(r ** 2 - offset ** 2);
    return Number.isNaN(half) ? [] : [main < 0.5 ? centre - half : centre + half];
  });
  if (hits.length === 0) return from;
  const hit = main < 0.5 ? Math.min(...hits) : Math.max(...hits);
  return isHorizontal
    ? { x: rect.x + hit * rect.width, y: from.y }
    : { x: from.x, y: rect.y + hit * rect.height };
}

/** From a point inside a shape to its outline, in the direction of the unit vector `unit`. */
export function distanceToOutline(outline: Outline, rect: Rect, from: Point, unit: Point): number {
  const { x, y, width, height } = rect;
  if (outline !== 'box') {
    // In the unit square, where the parts of the outline are circles; distances stay the same.
    const [px, py] = [(from.x - x) / width, (from.y - y) / height];
    const [dx, dy] = [unit.x / width, unit.y / height];
    const hits = ARCS[outline].flatMap(({ circle }) => {
      const [ox, oy] = [px - circle.x, py - circle.y];
      const a = dx ** 2 + dy ** 2;
      const b = ox * dx + oy * dy;
      const root = Math.sqrt(b ** 2 - a * (ox ** 2 + oy ** 2 - circle.r ** 2));
      return Number.isNaN(root) ? [] : [(root - b) / a];
    });
    const furthest = Math.max(...hits);
    if (furthest > 0) return furthest;
  }
  const toSide = (at: number, start: number, end: number, speed: number): number =>
    speed === 0 ? Number.POSITIVE_INFINITY : ((speed > 0 ? end : start) - at) / speed;
  return Math.min(toSide(from.x, x, x + width, unit.x), toSide(from.y, y, y + height, unit.y));
}

/** Whether a point is inside the outline, not just inside the rectangle around it. */
export function isWithin(outline: Outline, rect: Rect, at: Point): boolean {
  const { x, y, width, height } = rect;
  if (at.x < x || at.x > x + width || at.y < y || at.y > y + height) return false;
  if (outline === 'box') return true;
  const left = meetOutline(outline, rect, { x, y: at.y }, true);
  const right = meetOutline(outline, rect, { x: x + width, y: at.y }, true);
  // The notches of a cloud are open to one side only, so both directions count.
  const top = meetOutline(outline, rect, { x: at.x, y }, false);
  const bottom = meetOutline(outline, rect, { x: at.x, y: y + height }, false);
  return at.x >= left.x && at.x <= right.x && at.y >= top.y && at.y <= bottom.y;
}

function nearestOnBox({ x, y, width, height }: Rect, to: Point): Point {
  const inside = {
    x: Math.min(Math.max(to.x, x), x + width),
    y: Math.min(Math.max(to.y, y), y + height),
  };
  if (inside.x !== to.x || inside.y !== to.y) return inside;
  const sides = [
    { x, y: to.y },
    { x: x + width, y: to.y },
    { x: to.x, y },
    { x: to.x, y: y + height },
  ];
  return nearest(sides, to);
}

const distance = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);

const nearest = (points: readonly Point[], to: Point): Point =>
  points.reduce((best, point) => (distance(point, to) < distance(best, to) ? point : best));

const STEPS = 24;
const REFINEMENTS = 24;

/** The point of the outline that is closest to `to`, which may be inside or outside. */
export function nearestOnOutline(outline: Outline, rect: Rect, to: Point): Point {
  if (outline === 'box') return nearestOnBox(rect, to);
  const place = (arc: Arc, share: number): Point => {
    const { x, y } = pointAt(arc, share);
    return { x: rect.x + x * rect.width, y: rect.y + y * rect.height };
  };
  const candidates = ARCS[outline].map((arc) => {
    const steps = Array.from({ length: STEPS + 1 }, (_, step) => step / STEPS);
    const start = steps.reduce((best, share) =>
      distance(place(arc, share), to) < distance(place(arc, best), to) ? share : best,
    );
    // Narrows down between the neighbouring steps.
    let [low, high] = [Math.max(0, start - 1 / STEPS), Math.min(1, start + 1 / STEPS)];
    for (let i = 0; i < REFINEMENTS; i++) {
      const [a, b] = [low + (high - low) / 3, high - (high - low) / 3];
      if (distance(place(arc, a), to) < distance(place(arc, b), to)) high = b;
      else low = a;
    }
    return place(arc, (low + high) / 2);
  });
  return nearest(candidates, to);
}
