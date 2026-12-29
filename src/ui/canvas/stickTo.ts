import { stuckAt } from '../../domain/edit/lineEnds';
import type { DiagramNode, LineEnd, Point } from '../../domain/model/diagram';
import { isWithin, nearestOnOutline, outlineOf } from '../shapes/outline';

export interface Spot {
  readonly end: LineEnd;
  readonly at: Point;
  readonly node: DiagramNode;
}

/** The one drawn on top comes first: later shapes, then boundaries from small to large. */
const topFirst = (nodes: readonly DiagramNode[]): readonly DiagramNode[] => [
  ...nodes.filter(({ type }) => type !== 'boundary').reverse(),
  ...nodes
    .filter(({ type }) => type === 'boundary')
    .sort((a, b) => a.width * a.height - b.width * b.height),
];

/**
 * The place where a line end dropped at `at` sticks. Near an outline it moves onto that; inside a
 * shape it stays put. Boundaries stick at their outline only, so lines can be drawn inside them.
 */
export function stickTo(at: Point, nodes: readonly DiagramNode[], tolerance: number): Spot | null {
  for (const node of topFirst(nodes)) {
    const { x, y, width, height } = node;
    const isNear =
      at.x >= x - tolerance &&
      at.x <= x + width + tolerance &&
      at.y >= y - tolerance &&
      at.y <= y + height + tolerance;
    if (node.type === 'text' || !isNear) continue;
    const outline = outlineOf(node);
    const edge = nearestOnOutline(outline, node, at);
    if (Math.hypot(edge.x - at.x, edge.y - at.y) <= tolerance) {
      return { end: stuckAt(node.id, node, edge), at: edge, node };
    }
    if (node.type !== 'boundary' && isWithin(outline, node, at)) {
      return { end: stuckAt(node.id, node, at), at, node };
    }
  }
  return null;
}
