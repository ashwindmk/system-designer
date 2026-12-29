import {
  type DiagramContent,
  isEmpty,
  type Line,
  type LineEnd,
  type LineId,
  type NodeId,
  type Point,
} from '../model/diagram';
import { assignBoundaries, assignLines, withContents } from './boundaries';
import { loosen, rectsOf } from './lineEnds';

/**
 * The chosen nodes and lines, the contents of chosen boundaries, and the arrows and lines between
 * them.
 */
export function copy(content: DiagramContent, ids: ReadonlySet<NodeId | LineId>): DiagramContent {
  const copied = withContents(content.nodes, ids);
  const isCopied = (end: LineEnd): boolean => end.kind === 'stuck' && copied.has(end.nodeId);
  const isIncluded = ({ id, boundaryId, start, end }: Line): boolean =>
    ids.has(id) ||
    (boundaryId !== null && copied.has(boundaryId)) ||
    (isCopied(start) && isCopied(end));
  const rects = rectsOf(content.nodes);
  return {
    nodes: content.nodes.filter((node) => copied.has(node.id)),
    arrows: content.arrows.filter((arrow) => copied.has(arrow.source) && copied.has(arrow.target)),
    lines: content.lines
      .filter(isIncluded)
      .map((line) => loosen(line, rects, (id) => !copied.has(id))),
  };
}

export function paste(
  content: DiagramContent,
  clip: DiagramContent,
  offset: Point,
  newId: () => string,
): { readonly content: DiagramContent; readonly pasted: ReadonlySet<NodeId | LineId> } {
  if (isEmpty(clip)) return { content, pasted: new Set() };

  const idMap = new Map(clip.nodes.map((node) => [node.id, newId()]));
  const mapped = (id: NodeId): NodeId => idMap.get(id) ?? id;
  const mappedBoundary = (id: NodeId | null): NodeId | null =>
    id === null ? null : (idMap.get(id) ?? null);
  const nodes = clip.nodes.map((node) => ({
    ...node,
    id: mapped(node.id),
    x: node.x + offset.x,
    y: node.y + offset.y,
    boundaryId: mappedBoundary(node.boundaryId),
  }));
  const arrows = clip.arrows.map((arrow) => ({
    ...arrow,
    id: newId(),
    source: mapped(arrow.source),
    target: mapped(arrow.target),
  }));
  const place = (end: LineEnd): LineEnd =>
    end.kind === 'stuck'
      ? { ...end, nodeId: mapped(end.nodeId) }
      : { ...end, x: end.x + offset.x, y: end.y + offset.y };
  const lines = clip.lines.map((line) => ({
    ...line,
    id: newId(),
    start: place(line.start),
    end: place(line.end),
    boundaryId: mappedBoundary(line.boundaryId),
  }));
  const pasted = new Set([...nodes, ...lines].map(({ id }) => id));
  const isLoose = ({ id, boundaryId }: { id: string; boundaryId: NodeId | null }): boolean =>
    pasted.has(id) && boundaryId === null;
  const allNodes = assignBoundaries([...content.nodes, ...nodes], isLoose);
  return {
    content: {
      nodes: allNodes,
      arrows: [...content.arrows, ...arrows],
      lines: assignLines([...content.lines, ...lines], allNodes, isLoose),
    },
    pasted,
  };
}
