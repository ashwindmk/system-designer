import type { DiagramContent, DiagramNode, NodeId } from '../model/diagram';

export const contains = (boundary: DiagramNode, node: DiagramNode): boolean => {
  const x = node.x + node.width / 2;
  const y = node.y + node.height / 2;
  return (
    x >= boundary.x &&
    x <= boundary.x + boundary.width &&
    y >= boundary.y &&
    y <= boundary.y + boundary.height
  );
};

const area = (node: DiagramNode): number => node.width * node.height;

/** Gives the nodes chosen by `shouldAssign` to the smallest attached boundary around their centre. */
export function assignBoundaries(
  nodes: readonly DiagramNode[],
  shouldAssign: (node: DiagramNode) => boolean,
): readonly DiagramNode[] {
  const boundaries = nodes.filter((node) => node.attached).sort((a, b) => area(a) - area(b));
  return nodes.map((node) => {
    if (node.type === 'boundary' || !shouldAssign(node)) return node;
    const boundaryId = boundaries.find((boundary) => contains(boundary, node))?.id ?? null;
    return boundaryId === node.boundaryId ? node : { ...node, boundaryId };
  });
}

/** The given nodes plus the contents of any boundary among them. */
export function withContents(
  nodes: readonly DiagramNode[],
  ids: ReadonlySet<NodeId>,
): ReadonlySet<NodeId> {
  return new Set(
    nodes
      .filter((node) => ids.has(node.id) || (node.boundaryId !== null && ids.has(node.boundaryId)))
      .map((node) => node.id),
  );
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
  return {
    ...content,
    nodes: assignBoundaries(nodes, (node) => node.boundaryId === id || contains(boundary, node)),
  };
}
