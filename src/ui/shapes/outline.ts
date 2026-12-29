import type { DiagramNode, Outline, Point, Rect } from '../../domain/model/diagram';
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

const CIRCLES: Readonly<Record<Exclude<Outline, 'box'>, readonly Circle[]>> = {
  round: [{ x: 0.5, y: 0.5, r: 0.5 }],
  cloud: CLOUD,
};

/** Share of the width and height that a centred label may use without crossing the outline. */
export const LABEL_SHARE: Readonly<Record<Outline, Size>> = {
  box: { width: 1, height: 1 },
  round: { width: 0.72, height: 0.68 },
  cloud: { width: 0.7, height: 0.6 },
};

export function outlineOf(node: DiagramNode): Outline {
  if (node.type === 'round' || node.type === 'cloud') return node.type;
  return node.type === 'boundary' ? node.outline : 'box';
}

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

const CLOUD_ARCS = CLOUD.map((circle, index) => {
  const previous = CLOUD.at(index - 1) ?? circle;
  const next = CLOUD[(index + 1) % CLOUD.length] ?? circle;
  const [from, to] = [outerCrossing(previous, circle), outerCrossing(circle, next)];
  const cross = (from.x - circle.x) * (to.y - circle.y) - (from.y - circle.y) * (to.x - circle.x);
  return { circle, from, to, isLarge: cross < 0 };
});

/** The outline of a cloud with its corner at the origin. */
export function cloudPath({ width, height }: Size): string {
  const place = ({ x, y }: Point): string => `${(x * width).toFixed(2)} ${(y * height).toFixed(2)}`;
  const start = CLOUD_ARCS[0]?.from ?? { x: 0, y: 0 };
  const arcs = CLOUD_ARCS.map(({ circle, to, isLarge }) => {
    const radii = place({ x: circle.r, y: circle.r });
    return `A${radii} 0 ${isLarge ? 1 : 0} 1 ${place(to)}`;
  });
  return `M${place(start)}${arcs.join('')}Z`;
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
  const hits = CIRCLES[outline].flatMap(({ x, y, r }) => {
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
