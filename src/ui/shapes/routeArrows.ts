import type {
  Arrow,
  ArrowId,
  DiagramContent,
  NodeId,
  Outline,
  Point,
  Rect,
} from '../../domain/model/diagram';
import { distanceToOutline, outlineOf } from './outline';

export interface Route {
  readonly points: readonly Point[];
  readonly labelAt: Point;
}

/** Distance between neighbouring arrows that join the same two nodes; leaves room for a label. */
const SPACING = 20;
/** Such arrows spread over at most this share of the smallest side, so that all meet both nodes. */
const MAX_SPREAD = 0.6;

interface Shape {
  readonly rect: Rect;
  readonly outline: Outline;
}

const centreOf = ({ x, y, width, height }: Rect): Point => ({
  x: x + width / 2,
  y: y + height / 2,
});

const along = (from: Point, unit: Point, distance: number): Point => ({
  x: from.x + unit.x * distance,
  y: from.y + unit.y * distance,
});

const isInside = (inner: Rect, outer: Rect): boolean =>
  inner.x >= outer.x &&
  inner.y >= outer.y &&
  inner.x + inner.width <= outer.x + outer.width &&
  inner.y + inner.height <= outer.y + outer.height;

/** The ends of an arrow that runs `aside` of the line between both centres. */
function endsOf(source: Shape, target: Shape, aside: number): readonly [Point, Point] {
  const [from, to] = [centreOf(source.rect), centreOf(target.rect)];
  const distance = Math.hypot(to.x - from.x, to.y - from.y);
  const unit =
    distance === 0
      ? { x: 1, y: 0 }
      : { x: (to.x - from.x) / distance, y: (to.y - from.y) / distance };
  const back = { x: -unit.x, y: -unit.y };
  const normal = { x: -unit.y, y: unit.x };
  const [start, end] = [along(from, normal, aside), along(to, normal, aside)];
  const meet = ({ rect, outline }: Shape, origin: Point, direction: Point): Point =>
    along(origin, direction, distanceToOutline(outline, rect, origin, direction));

  // Between a node and the boundary around it, an arrow takes the short way out.
  if (isInside(source.rect, target.rect)) {
    return [meet(source, start, back), meet(target, start, back)];
  }
  if (isInside(target.rect, source.rect)) {
    return [meet(source, end, unit), meet(target, end, unit)];
  }
  const [first, last] = [meet(source, start, unit), meet(target, end, back)];
  const isApart = (last.x - first.x) * unit.x + (last.y - first.y) * unit.y > 0;
  return isApart ? [first, last] : [start, end];
}

/** How far each arrow runs beside the line between its nodes, so arrows with the same two differ. */
function spread(
  arrows: readonly Arrow[],
  rects: ReadonlyMap<NodeId, Rect>,
): ReadonlyMap<ArrowId, number> {
  const pairs = new Map<string, Arrow[]>();
  for (const arrow of arrows) {
    const key = JSON.stringify([arrow.source, arrow.target].sort());
    const pair = pairs.get(key);
    if (pair) pair.push(arrow);
    else pairs.set(key, [arrow]);
  }
  return new Map(
    [...pairs.values()].flatMap((pair) => {
      const last = pair.length - 1;
      if (last === 0) return [];
      const sides = pair
        .slice(0, 1)
        .flatMap(({ source, target }) =>
          [rects.get(source), rects.get(target)].flatMap((rect) =>
            rect ? [rect.width, rect.height] : [],
          ),
        );
      const spacing = Math.min(SPACING, (MAX_SPREAD * Math.min(...sides)) / last);
      return pair.map(({ id, source, target }, index) => {
        // The two directions of an arrow have opposite sides.
        const sign = source < target ? 1 : -1;
        return [id, sign * (index - last / 2) * spacing] as const;
      });
    }),
  );
}

/** Straight arrows between the centres of nodes, from outline to outline. */
export function routeArrows(
  { nodes, arrows }: Pick<DiagramContent, 'nodes' | 'arrows'>,
  rects: ReadonlyMap<NodeId, Rect>,
): ReadonlyMap<ArrowId, Route> {
  const outlines = new Map(nodes.map((node) => [node.id, outlineOf(node)]));
  const shapeOf = (id: NodeId): Shape | null => {
    const [rect, outline] = [rects.get(id), outlines.get(id)];
    return rect && outline ? { rect, outline } : null;
  };
  const asides = spread(arrows, rects);
  return new Map(
    arrows.flatMap(({ id, source, target }) => {
      const [from, to] = [shapeOf(source), shapeOf(target)];
      if (!from || !to) return [];
      const [start, end] = endsOf(from, to, asides.get(id) ?? 0);
      const labelAt = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };
      return [[id, { points: [start, end], labelAt }]];
    }),
  );
}
