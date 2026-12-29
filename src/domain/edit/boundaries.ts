import type { DiagramContent, DiagramNode, Line, NodeId, Rect } from '../model/diagram';
import { lineBox, rectsOf } from './lineEnds';

const area = (node: DiagramNode): number => node.width * node.height;

const covers = (outer: DiagramNode, { x, y, width, height }: Rect): boolean =>
  x >= outer.x &&
  x + width <= outer.x + outer.width &&
  y >= outer.y &&
  y + height <= outer.y + outer.height;

/**
 * A boundary is inside another when it fits entirely and is smaller, so two can never contain each
 * other. Any other node is inside when its centre is.
 */
export function isInside(outer: DiagramNode, node: DiagramNode): boolean {
  if (outer.type !== 'boundary') return false;
  if (node.type === 'boundary') return area(node) < area(outer) && covers(outer, node);
  const centre = { x: node.x + node.width / 2, y: node.y + node.height / 2, width: 0, height: 0 };
  return covers(outer, centre);
}

/** Boundaries only, outer ones before the ones inside them. */
export const outerFirst = (nodes: readonly DiagramNode[]): readonly DiagramNode[] =>
  nodes.filter((node) => node.type === 'boundary').sort((a, b) => area(b) - area(a));

/** Gives the nodes chosen by `shouldAssign` to the smallest attached boundary around them. */
export function assignBoundaries(
  nodes: readonly DiagramNode[],
  shouldAssign: (node: DiagramNode) => boolean,
): readonly DiagramNode[] {
  const boundaries = nodes.filter((node) => node.attached).sort((a, b) => area(a) - area(b));
  return nodes.map((node) => {
    if (!shouldAssign(node)) return node;
    const boundaryId = boundaries.find((boundary) => isInside(boundary, node))?.id ?? null;
    return boundaryId === node.boundaryId ? node : { ...node, boundaryId };
  });
}

/** The same for lines, which are inside a boundary when both of their ends are. */
export function assignLines(
  lines: readonly Line[],
  nodes: readonly DiagramNode[],
  shouldAssign: (line: Line) => boolean,
): readonly Line[] {
  if (!lines.some(shouldAssign)) return lines;
  const rects = rectsOf(nodes);
  const boundaries = nodes.filter((node) => node.attached).sort((a, b) => area(a) - area(b));
  return lines.map((line) => {
    if (!shouldAssign(line)) return line;
    const box = lineBox(line, rects);
    const boundaryId = boundaries.find((boundary) => covers(boundary, box))?.id ?? null;
    return boundaryId === line.boundaryId ? line : { ...line, boundaryId };
  });
}

/** The given nodes plus everything that boundaries among them carry, at any depth. */
export function withContents(
  nodes: readonly DiagramNode[],
  ids: ReadonlySet<NodeId>,
): ReadonlySet<NodeId> {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const isIncluded = (node: DiagramNode | undefined): boolean =>
    node !== undefined &&
    (ids.has(node.id) || (node.boundaryId !== null && isIncluded(byId.get(node.boundaryId))));
  return new Set(nodes.filter(isIncluded).map((node) => node.id));
}

/** Makes a boundary carry the nodes inside it, or lets go of them. */
export function setAttached(
  content: DiagramContent,
  id: NodeId,
  attached: boolean,
): DiagramContent {
  const boundary = content.nodes.find((node) => node.id === id);
  if (boundary?.type !== 'boundary' || boundary.attached === attached) return content;
  const nodes = content.nodes.map((node) => (node.id === id ? { ...node, attached } : node));
  const rects = rectsOf(nodes);
  return {
    ...content,
    nodes: assignBoundaries(nodes, (node) => node.boundaryId === id || isInside(boundary, node)),
    lines: assignLines(
      content.lines,
      nodes,
      (line) => line.boundaryId === id || covers(boundary, lineBox(line, rects)),
    ),
  };
}
