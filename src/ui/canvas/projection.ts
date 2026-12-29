import type { Edge, Node } from '@xyflow/react';
import { outerFirst } from '../../domain/edit/boundaries';
import type { Arrow, DiagramContent, DiagramNode, Point, Rect } from '../../domain/model/diagram';
import { NODE_TYPE_SPECS } from '../../domain/model/nodeTypes';
import { iconLabel } from '../shapes/iconSet';
import type { Route } from '../shapes/routeArrows';
import { routeDiagram } from '../shapes/routeDiagram';

export type FlowNode = Node<{ readonly node: DiagramNode }, 'shape'>;
export type FlowEdge = Edge<{ readonly arrow: Arrow; readonly route: Route }, 'arrow'>;

type Selection = ReadonlySet<string>;

// Fixed layers, matching the drawing order of exports.
const LAYER = { boundary: 0, arrow: 1, node: 2 } as const;

const ORIGIN: Point = { x: 0, y: 0 };

/** An icon without text is known by what it shows. */
const nameOf = (node: DiagramNode): string =>
  node.label || (node.type === 'icon' ? iconLabel(node.icon) : '');

/** React Flow wants positions relative to the parent; the domain keeps them absolute. */
function toFlowNode(node: DiagramNode, parent: Point, selection: Selection): FlowNode {
  const { id, type, x, y, width, height, boundaryId } = node;
  return {
    id,
    type: 'shape',
    position: { x: x - parent.x, y: y - parent.y },
    width,
    height,
    selected: selection.has(id),
    zIndex: type === 'boundary' ? LAYER.boundary : LAYER.node,
    ariaLabel: `${NODE_TYPE_SPECS[type].label}: ${nameOf(node)}`,
    data: { node },
    ...(boundaryId !== null && { parentId: boundaryId }),
  };
}

export function toFlowNodes(
  { nodes }: DiagramContent,
  selection: Selection,
  previous: readonly FlowNode[],
): FlowNode[] {
  const boundaries = outerFirst(nodes);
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

/** Absolute positions and live sizes, which run ahead of the diagram during a drag or resize. */
export function liveRects(nodes: readonly FlowNode[]): ReadonlyMap<string, Rect> {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const originOf = ({ parentId }: FlowNode): Point => {
    const parent = parentId === undefined ? undefined : byId.get(parentId);
    if (!parent) return ORIGIN;
    const { x, y } = originOf(parent);
    return { x: x + parent.position.x, y: y + parent.position.y };
  };
  return new Map(
    nodes.map((node) => {
      const origin = originOf(node);
      const { width, height } = node.data.node;
      return [
        node.id,
        {
          x: origin.x + node.position.x,
          y: origin.y + node.position.y,
          width: node.width ?? width,
          height: node.height ?? height,
        },
      ];
    }),
  );
}

const isSameRoute = (a: Route, b: Route): boolean =>
  a.points.length === b.points.length &&
  a.points.every((point, index) => {
    const other = b.points[index];
    return point.x === other?.x && point.y === other.y;
  });

/** Reuses the previous edge when nothing about it changed, so only affected arrows are redrawn. */
export function toFlowEdges(
  { nodes, arrows }: DiagramContent,
  selection: Selection,
  flowNodes: readonly FlowNode[],
  previous: readonly FlowEdge[],
): FlowEdge[] {
  const labels = new Map(nodes.map((node) => [node.id, nameOf(node)]));
  const routes = routeDiagram({ nodes, arrows }, liveRects(flowNodes));
  const previousById = new Map(previous.map((edge) => [edge.id, edge]));
  return arrows.flatMap((arrow) => {
    const route = routes.get(arrow.id);
    if (!route) return [];
    const selected = selection.has(arrow.id);
    const ariaLabel = `Arrow from ${labels.get(arrow.source)} to ${labels.get(arrow.target)}`;
    const old = previousById.get(arrow.id);
    if (
      old?.data?.arrow === arrow &&
      old.selected === selected &&
      old.ariaLabel === ariaLabel &&
      isSameRoute(old.data.route, route)
    ) {
      return [old];
    }
    return [
      {
        id: arrow.id,
        type: 'arrow',
        source: arrow.source,
        target: arrow.target,
        selected,
        zIndex: LAYER.arrow,
        ariaLabel,
        data: { arrow, route },
      },
    ];
  });
}

/** The given nodes plus everything they carry. */
export function withCarried(
  nodes: readonly FlowNode[],
  ids: ReadonlySet<string>,
): ReadonlySet<string> {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const isIncluded = (node: FlowNode | undefined): boolean =>
    node !== undefined &&
    (ids.has(node.id) || (node.parentId !== undefined && isIncluded(byId.get(node.parentId))));
  return new Set(nodes.filter(isIncluded).map((node) => node.id));
}

/** Shifts dragged nodes, except those that move along with a dragged boundary anyway. */
export function shiftNodes(
  nodes: readonly FlowNode[],
  ids: ReadonlySet<string>,
  { x, y }: Point,
): FlowNode[] {
  const inside = withCarried(nodes, ids);
  return nodes.map((node) => {
    const isCarried = node.parentId !== undefined && inside.has(node.parentId);
    if (!ids.has(node.id) || isCarried) return node;
    return { ...node, position: { x: node.position.x + x, y: node.position.y + y } };
  });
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
  const isCarried = ({ boundaryId }: DiagramNode): boolean => {
    if (boundaryId === null) return false;
    const boundary = nodes.get(boundaryId);
    return ids.has(boundaryId) || (boundary !== undefined && isCarried(boundary));
  };
  for (const { id, position } of changes) {
    const node = nodes.get(id);
    // Contents of a moving boundary keep their relative position, so they say nothing about the move.
    if (!node || isCarried(node)) continue;
    const origin = node.boundaryId === null ? ORIGIN : (nodes.get(node.boundaryId) ?? ORIGIN);
    const delta = {
      x: origin.x + position.x - node.x,
      y: origin.y + position.y - node.y,
    };
    return delta.x === 0 && delta.y === 0 ? null : { ids, delta };
  }
  return null;
}
