import type { DiagramContent, NodeId, Point } from '../model/diagram';
import { assignBoundaries, withContents } from './boundaries';

/** The chosen nodes, the contents of chosen boundaries, and the arrows between them. */
export function copy(content: DiagramContent, ids: ReadonlySet<NodeId>): DiagramContent {
  const copied = withContents(content.nodes, ids);
  return {
    nodes: content.nodes.filter((node) => copied.has(node.id)),
    arrows: content.arrows.filter((arrow) => copied.has(arrow.source) && copied.has(arrow.target)),
    lines: [],
  };
}

export function paste(
  content: DiagramContent,
  clip: DiagramContent,
  offset: Point,
  newId: () => string,
): { readonly content: DiagramContent; readonly pasted: ReadonlySet<NodeId> } {
  if (clip.nodes.length === 0) return { content, pasted: new Set() };

  const idMap = new Map(clip.nodes.map((node) => [node.id, newId()]));
  const mapped = (id: NodeId): NodeId => idMap.get(id) ?? id;
  const nodes = clip.nodes.map((node) => ({
    ...node,
    id: mapped(node.id),
    x: node.x + offset.x,
    y: node.y + offset.y,
    boundaryId: node.boundaryId === null ? null : (idMap.get(node.boundaryId) ?? null),
  }));
  const arrows = clip.arrows.map((arrow) => ({
    ...arrow,
    id: newId(),
    source: mapped(arrow.source),
    target: mapped(arrow.target),
  }));
  const loose = new Set(nodes.filter((node) => node.boundaryId === null).map((node) => node.id));
  return {
    content: {
      ...content,
      nodes: assignBoundaries([...content.nodes, ...nodes], ({ id }) => loose.has(id)),
      arrows: [...content.arrows, ...arrows],
    },
    pasted: new Set(nodes.map((node) => node.id)),
  };
}
