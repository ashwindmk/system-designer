import type { Edge, Node } from '@xyflow/react';
import { outerFirst } from '../../domain/edit/boundaries';
import { boxAround, endPoint, lineBox, rectsOf } from '../../domain/edit/lineEnds';
import type {
  Arrow,
  DiagramContent,
  DiagramNode,
  Line,
  LineEnd,
  NodeId,
  Point,
  Rect,
} from '../../domain/model/diagram';
import { NODE_TYPE_SPECS } from '../../domain/model/nodeTypes';
import { iconLabel } from '../shapes/iconSet';
import type { Route } from '../shapes/routeArrows';
import { routeDiagram } from '../shapes/routeDiagram';

export type ShapeFlowNode = Node<{ readonly node: DiagramNode }, 'shape'>;
/** The box around a line, with some room; `start` and `end` are relative to its corner. */
export type LineFlowNode = Node<
  { readonly line: Line; readonly start: Point; readonly end: Point },
  'line'
>;
export type FlowNode = ShapeFlowNode | LineFlowNode;
export type FlowEdge = Edge<{ readonly arrow: Arrow; readonly route: Route }, 'arrow'>;

type Selection = ReadonlySet<string>;

// Fixed layers, matching the drawing order of exports.
const LAYER = { boundary: 0, arrow: 1, node: 2, line: 3 } as const;

/** Gives level and upright lines an area, which selecting with a box needs. */
const LINE_MARGIN = 10;

const ORIGIN: Point = { x: 0, y: 0 };
const NOTHING: ReadonlySet<string> = new Set();

export const shapesOf = (nodes: readonly FlowNode[]): readonly ShapeFlowNode[] =>
  nodes.filter((node): node is ShapeFlowNode => node.type === 'shape');

/** An icon without text is known by what it shows. */
const nameOf = (node: DiagramNode): string =>
  node.label || (node.type === 'icon' ? iconLabel(node.icon) : '');

/** React Flow wants positions relative to the parent; the domain keeps them absolute. */
function toFlowNode(node: DiagramNode, parent: Point, selection: Selection): ShapeFlowNode {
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
  content: DiagramContent,
  selection: Selection,
  previous: readonly FlowNode[],
): FlowNode[] {
  const { nodes } = content;
  const boundaries = outerFirst(nodes);
  const others = nodes.filter((node) => node.type !== 'boundary');
  const origins = new Map<string, Point>(boundaries.map((node) => [node.id, node]));
  const measured = new Map(previous.map((node) => [node.id, node.measured]));
  // React Flow expects a parent to come before its children.
  const shapes = [...boundaries, ...others].map((node) => {
    const origin = node.boundaryId === null ? ORIGIN : (origins.get(node.boundaryId) ?? ORIGIN);
    const flowNode = toFlowNode(node, origin, selection);
    // Keeping the measurement avoids a blank frame while React Flow measures again.
    return measured.get(node.id)
      ? { ...flowNode, measured: { width: node.width, height: node.height } }
      : flowNode;
  });
  return [...shapes, ...toFlowLines(content, selection, shapes, previous, NOTHING)];
}

const isSamePoint = (a: Point, b: Point): boolean => a.x === b.x && a.y === b.y;

/** Lines at their live places, reusing the previous node of every line that did not change. */
function toFlowLines(
  { nodes, lines }: DiagramContent,
  selection: Selection,
  shapes: readonly ShapeFlowNode[],
  previous: readonly FlowNode[],
  dragged: ReadonlySet<string>,
): readonly LineFlowNode[] {
  if (lines.length === 0) return [];
  const rects = liveRects(shapes);
  const saved = rectsOf(nodes);
  const previousById = new Map(
    previous.flatMap((node) => (node.type === 'line' ? [[node.id, node] as const] : [])),
  );
  /** How far a boundary has been moved. One that is resized does not take its lines along. */
  const shiftOf = (boundaryId: NodeId | null): Point => {
    const from = boundaryId === null ? undefined : saved.get(boundaryId);
    const to = boundaryId === null ? undefined : rects.get(boundaryId);
    if (!from || !to || from.width !== to.width || from.height !== to.height) return ORIGIN;
    return { x: to.x - from.x, y: to.y - from.y };
  };
  return lines.map((line) => {
    const old = previousById.get(line.id);
    // React Flow moves these itself, whole.
    if (old && dragged.has(line.id)) return old;
    const shift = shiftOf(line.boundaryId);
    const place = (end: LineEnd): Point => {
      const { x, y } = endPoint(end, rects);
      return end.kind === 'free' ? { x: x + shift.x, y: y + shift.y } : { x, y };
    };
    const [start, end] = [place(line.start), place(line.end)];
    const box = boxAround(start, end);
    const position = { x: box.x - LINE_MARGIN, y: box.y - LINE_MARGIN };
    const inBox = ({ x, y }: Point): Point => ({ x: x - position.x, y: y - position.y });
    const data = { line, start: inBox(start), end: inBox(end) };
    const selected = selection.has(line.id);
    if (
      old?.data.line === line &&
      old.selected === selected &&
      isSamePoint(old.position, position) &&
      isSamePoint(old.data.start, data.start) &&
      isSamePoint(old.data.end, data.end)
    ) {
      return old;
    }
    const size = { width: box.width + 2 * LINE_MARGIN, height: box.height + 2 * LINE_MARGIN };
    return {
      id: line.id,
      type: 'line',
      position,
      ...size,
      selected,
      zIndex: LAYER.line,
      ariaLabel: line.label ? `Line: ${line.label}` : 'Line',
      // Only what is drawn reacts to the pointer, not the whole box.
      style: { pointerEvents: 'none' },
      data,
      ...(old?.measured && { measured: size }),
    };
  });
}

/** Brings lines up to date with a drag or resize in progress. */
export function withLines(
  content: DiagramContent,
  selection: Selection,
  nodes: readonly FlowNode[],
  dragged: ReadonlySet<string>,
): FlowNode[] {
  if (content.lines.length === 0) return [...nodes];
  const shapes = shapesOf(nodes);
  return [...shapes, ...toFlowLines(content, selection, shapes, nodes, dragged)];
}

/** The tight boxes of lines, without their margin. */
export const lineRects = (nodes: readonly FlowNode[]): ReadonlyMap<string, Rect> =>
  new Map(
    nodes.flatMap((node) => {
      if (node.type !== 'line') return [];
      const { position, data } = node;
      const { x, y, width, height } = boxAround(data.start, data.end);
      return [[node.id, { x: position.x + x, y: position.y + y, width, height }] as const];
    }),
  );

/** Updates selection only, leaving a drag in progress untouched. */
export const withSelection = (nodes: readonly FlowNode[], selection: Selection): FlowNode[] =>
  nodes.map((node) => {
    const selected = selection.has(node.id);
    return node.selected === selected ? node : { ...node, selected };
  });

/** Absolute positions and live sizes of shapes, which run ahead of the diagram during a drag or resize. */
export function liveRects(nodes: readonly FlowNode[]): ReadonlyMap<string, Rect> {
  const shapes = shapesOf(nodes);
  const byId = new Map(shapes.map((node) => [node.id, node]));
  const originOf = ({ parentId }: ShapeFlowNode): Point => {
    const parent = parentId === undefined ? undefined : byId.get(parentId);
    if (!parent) return ORIGIN;
    const { x, y } = originOf(parent);
    return { x: x + parent.position.x, y: y + parent.position.y };
  };
  return new Map(
    shapes.map((node) => {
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
  const lines = new Map(content.lines.map((line) => [line.id, line]));
  const isCarried = ({ boundaryId }: DiagramNode): boolean => {
    if (boundaryId === null) return false;
    const boundary = nodes.get(boundaryId);
    return ids.has(boundaryId) || (boundary !== undefined && isCarried(boundary));
  };
  const toResult = (delta: Point) => (delta.x === 0 && delta.y === 0 ? null : { ids, delta });
  for (const { id, position } of changes) {
    const line = lines.get(id);
    if (line) {
      const { x, y } = lineBox(line, nodes);
      return toResult({ x: position.x + LINE_MARGIN - x, y: position.y + LINE_MARGIN - y });
    }
    const node = nodes.get(id);
    // Contents of a moving boundary keep their relative position, so they say nothing about the move.
    if (!node || isCarried(node)) continue;
    const origin = node.boundaryId === null ? ORIGIN : (nodes.get(node.boundaryId) ?? ORIGIN);
    return toResult({
      x: origin.x + position.x - node.x,
      y: origin.y + position.y - node.y,
    });
  }
  return null;
}
