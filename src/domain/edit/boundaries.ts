import type { DiagramNode, NodeId } from '../model/diagram';

const contains = (boundary: DiagramNode, node: DiagramNode): boolean => {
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

/** Sets `boundaryId` of the nodes chosen by `shouldAssign` to the smallest boundary around their centre. */
export function assignBoundaries(
  nodes: readonly DiagramNode[],
  shouldAssign: (id: NodeId) => boolean,
): readonly DiagramNode[] {
  const boundaries = nodes
    .filter((node) => node.type === 'boundary')
    .sort((a, b) => area(a) - area(b));
  return nodes.map((node) => {
    if (node.type === 'boundary' || !shouldAssign(node.id)) return node;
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
