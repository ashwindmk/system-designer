import type {
  ArrowId,
  DiagramContent,
  DiagramNode,
  NodeId,
  Point,
  Rect,
} from '../../domain/model/diagram';
import { meetOutline, outlineOf } from './outline';
import { type Route, routeArrows } from './routeArrows';

/** Routes run between rectangles; this lengthens their ends up to outlines that are not boxes. */
export function routeDiagram(
  { nodes, arrows }: Pick<DiagramContent, 'nodes' | 'arrows'>,
  rects: ReadonlyMap<NodeId, Rect>,
): ReadonlyMap<ArrowId, Route> {
  const routes = routeArrows(rects, arrows);
  const shaped = new Map<NodeId, DiagramNode>(
    nodes.filter((node) => outlineOf(node) !== 'box').map((node) => [node.id, node]),
  );
  if (shaped.size === 0) return routes;

  const reach = (id: NodeId, end: Point | undefined, next: Point | undefined): Point[] => {
    if (!end || !next) return [];
    const node = shaped.get(id);
    const rect = rects.get(id);
    return [node && rect ? meetOutline(outlineOf(node), rect, end, end.y === next.y) : end];
  };
  return new Map(
    arrows.flatMap(({ id, source, target }) => {
      const route = routes.get(id);
      if (!route) return [];
      const { points } = route;
      const first = reach(source, points[0], points[1]);
      const last = reach(target, points.at(-1), points.at(-2));
      return [[id, { ...route, points: [...first, ...points.slice(1, -1), ...last] }]];
    }),
  );
}
