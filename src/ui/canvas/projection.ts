import type { Edge, Node } from '@xyflow/react';
import type { Arrow, DiagramContent, DiagramNode, Point } from '../../domain/model/diagram';
import { NODE_TYPE_SPECS } from '../../domain/model/nodeTypes';
import { pairOffset } from '../shapes/routeArrow';

export type FlowNode = Node<{ readonly node: DiagramNode }, 'shape'>;
export type FlowEdge = Edge<{ readonly arrow: Arrow; readonly offset: number }, 'arrow'>;

type Selection = ReadonlySet<string>;

// Fixed layers, matching the drawing order of exports.
const LAYER = { boundary: 0, arrow: 1, node: 2 } as const;

const ORIGIN: Point = { x: 0, y: 0 };

/** React Flow wants positions relative to the parent; the domain keeps them absolute. */
function toFlowNode(node: DiagramNode, parent: Point, selection: Selection): FlowNode {
  const { id, type, x, y, width, height, label, boundaryId } = node;
  return {
    id,
    type: 'shape',
    position: { x: x - parent.x, y: y - parent.y },
    width,
    height,
    selected: selection.has(id),
    zIndex: type === 'boundary' ? LAYER.boundary : LAYER.node,
    ariaLabel: `${NODE_TYPE_SPECS[type].label}: ${label}`,
    data: { node },
    ...(boundaryId !== null && { parentId: boundaryId }),
  };
}

export function toFlowNodes(
  { nodes }: DiagramContent,
  selection: Selection,
  previous: readonly FlowNode[],
): FlowNode[] {
  const boundaries = nodes.filter((node) => node.type === 'boundary');
  const others = nodes.filter((node) => node.type !== 'boundary');
  const origins = new Map<string, Point>(boundaries.map((node) => [node.id, node]));
  const measured = new Map(previous.map((node) => [node.id, node.measured]));
  // React Flow expects a parent to come before its children.
  return [...boundaries, ...others].map((node) => {
    const origin = node.boundaryId === null ? ORIGIN : (origins.get(node.boundaryId) ?? ORIGIN);
    const flowNode = toFlowNode(node, origin, selection);
    // Keeping the measurement avoids a blank frame while React Flow measures again.
    return measured.get(node.id)
      ? { ...flowNode, measured: { width: node.width, height: node.height } }
      : flowNode;
  });
}

/** Updates selection only, leaving a drag in progress untouched. */
export const withSelection = (nodes: readonly FlowNode[], selection: Selection): FlowNode[] =>
  nodes.map((node) => {
    const selected = selection.has(node.id);
    return node.selected === selected ? node : { ...node, selected };
  });

export function toFlowEdges({ nodes, arrows }: DiagramContent, selection: Selection): FlowEdge[] {
  const labels = new Map(nodes.map((node) => [node.id, node.label]));
  return arrows.map((arrow) => ({
    id: arrow.id,
    type: 'arrow',
    source: arrow.source,
    target: arrow.target,
    selected: selection.has(arrow.id),
    zIndex: LAYER.arrow,
    ariaLabel: `Arrow from ${labels.get(arrow.source)} to ${labels.get(arrow.target)}`,
    data: { arrow, offset: pairOffset(arrow, arrows) },
  }));
}

export interface PositionChange {
  readonly id: string;
  readonly position: Point;
}

/** Turns the final positions of a drag into one move, or null when nothing moved. */
export function toMove(
  content: DiagramContent,
  changes: readonly PositionChange[],
): { readonly ids: ReadonlySet<string>; readonly delta: Point } | null {
  const ids = new Set(changes.map(({ id }) => id));
  const nodes = new Map(content.nodes.map((node) => [node.id, node]));
  for (const { id, position } of changes) {
    const node = nodes.get(id);
    // A child of a moving boundary keeps its relative position, so it says nothing about the move.
    if (!node || (node.boundaryId !== null && ids.has(node.boundaryId))) continue;
    const origin = node.boundaryId === null ? ORIGIN : (nodes.get(node.boundaryId) ?? ORIGIN);
    const delta = {
      x: origin.x + position.x - node.x,
      y: origin.y + position.y - node.y,
    };
    return delta.x === 0 && delta.y === 0 ? null : { ids, delta };
  }
  return null;
}
