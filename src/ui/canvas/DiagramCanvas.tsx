import {
  Background,
  ConnectionLineType,
  ConnectionMode,
  Controls,
  type EdgeTypes,
  type NodeTypes,
  type OnConnectEnd,
  type OnEdgesChange,
  type OnNodesChange,
  ReactFlow,
  type ReactFlowInstance,
  SelectionMode,
} from '@xyflow/react';
import '@xyflow/react/dist/base.css';
import {
  type DragEvent,
  type ReactElement,
  type Ref,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { TextFormat } from '../../domain/edit/details';
import type {
  DiagramContent,
  LineEnd,
  LineId,
  NodeId,
  Outline,
  Point,
  Rect,
} from '../../domain/model/diagram';
import { GRID, isEmpty } from '../../domain/model/diagram';
import type { Tool } from '../../domain/model/tools';
import { readDraggedTool } from '../editor/dragType';
import { boundsOf } from '../shapes/boundsOf';
import type { Palette } from '../shapes/palette';
import type { MeasureText } from '../shapes/text';
import { isAddTextSpot } from './AddTextSpot';
import { ArrowEdge } from './ArrowEdge';
import { type Alignment, alignDrag } from './alignDrag';
import { CanvasContext, type CanvasContextValue } from './CanvasContext';
import { GuideLines } from './GuideLines';
import { LineNode } from './LineNode';
import {
  type FlowEdge,
  type FlowNode,
  lineRects,
  liveRects,
  shiftNodes,
  toFlowEdges,
  toFlowNodes,
  toMove,
  withCarried,
  withLines,
  withSelection,
} from './projection';
import { ShapeNode } from './ShapeNode';

// Defined once: React Flow re-creates every node when these change identity.
const NODE_TYPES: NodeTypes = { shape: ShapeNode, line: LineNode };
const EDGE_TYPES: EdgeTypes = { arrow: ArrowEdge };
const SNAP_GRID: [number, number] = [GRID, GRID];
const MIDDLE_BUTTON = [1];
const ZOOM_KEYS = ['Meta', 'Control'];
/** In screen pixels. */
const ALIGN_TOLERANCE = 5;
const UNALIGNED: Alignment = { delta: { x: 0, y: 0 }, guides: [] };
const FIT_OPTIONS = { padding: 60, maxZoom: 1 };

/** Clicks on the buttons above a node reach the canvas as clicks on the node. */
const isOnNodeToolbar = (target: EventTarget): boolean =>
  target instanceof Element && target.closest('.react-flow__node-toolbar') !== null;

const overlaps = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

export interface CanvasHandle {
  /** Centre of the visible area, in diagram coordinates. */
  viewCentre(): Point;
}

export interface CanvasActions {
  readonly onAdd: (tool: Tool, at: Point) => void;
  readonly onMove: (ids: ReadonlySet<NodeId>, delta: Point) => void;
  readonly onResize: (id: NodeId, rect: Rect) => void;
  readonly onSetAttached: (id: NodeId, attached: boolean) => void;
  /** Of the selected boundaries and plain shapes. */
  readonly onSetOutline: (outline: Outline) => void;
  /** Of the selected texts. */
  readonly onSetTextFormat: (format: TextFormat) => void;
  readonly onToggleItem: (id: NodeId, index: number) => void;
  readonly onMoveLineEnd: (id: LineId, which: 'start' | 'end', to: LineEnd) => void;
  readonly onConnect: (source: NodeId, target: NodeId) => void;
  readonly onSelect: (changes: readonly { id: string; selected: boolean }[]) => void;
  readonly onStartEditing: (id: string) => void;
  readonly onFinishEditing: (label: string) => void;
  readonly onCancelEditing: () => void;
}

interface DiagramCanvasProps {
  readonly content: DiagramContent;
  readonly selection: ReadonlySet<string>;
  readonly editing: string | null;
  readonly palette: Palette;
  readonly measure: MeasureText;
  /** Must keep its identity between renders. */
  readonly actions: CanvasActions;
  readonly ref?: Ref<CanvasHandle>;
}

export function DiagramCanvas(props: DiagramCanvasProps): ReactElement {
  const { content, selection, editing, palette, measure, actions, ref } = props;
  const container = useRef<HTMLDivElement>(null);
  const flow = useRef<ReactFlowInstance<FlowNode, FlowEdge> | null>(null);

  // React Flow's own copy of the diagram: it runs ahead of `content` during a drag or resize.
  const [projection, setProjection] = useState(() => {
    const nodes = toFlowNodes(content, selection, []);
    return { content, selection, nodes, edges: toFlowEdges(content, selection, nodes, []) };
  });
  if (projection.content !== content || projection.selection !== selection) {
    const nodes =
      projection.content === content
        ? withSelection(projection.nodes, selection)
        : toFlowNodes(content, selection, projection.nodes);
    const edges = toFlowEdges(content, selection, nodes, projection.edges);
    setProjection({ content, selection, nodes, edges });
  }
  const [isDragging, setIsDragging] = useState(false);
  const [guides, setGuides] = useState(UNALIGNED.guides);
  const isAltHeld = useRef(false);
  // Otherwise React Flow waits for the first shape and then jumps to it.
  const [startsWithNodes] = useState(!isEmpty(content));

  useImperativeHandle(ref, () => ({
    viewCentre: () => {
      const box = container.current?.getBoundingClientRect();
      if (!box || !flow.current) return { x: 0, y: 0 };
      return flow.current.screenToFlowPosition({
        x: box.x + box.width / 2,
        y: box.y + box.height / 2,
      });
    },
  }));

  const visibleArea = (instance: ReactFlowInstance<FlowNode, FlowEdge>): Rect => {
    const { left, top, right, bottom } =
      container.current?.getBoundingClientRect() ?? new DOMRect();
    const exact = { snapToGrid: false };
    const start = instance.screenToFlowPosition({ x: left, y: top }, exact);
    const end = instance.screenToFlowPosition({ x: right, y: bottom }, exact);
    return { ...start, width: end.x - start.x, height: end.y - start.y };
  };

  /** Aligns nodes at the unsnapped positions that React Flow reports during a drag. */
  const align = (nodes: readonly FlowNode[], dragged: ReadonlySet<string>): Alignment => {
    if (!flow.current || dragged.size === 0) return UNALIGNED;
    const rects = liveRects(nodes);
    const moving = withCarried(nodes, dragged);
    const area = visibleArea(flow.current);
    const others = [...rects].flatMap(([id, rect]) =>
      !moving.has(id) && overlaps(rect, area) ? [rect] : [],
    );
    const box = boundsOf(
      [...rects, ...lineRects(nodes)].flatMap(([id, rect]) => (dragged.has(id) ? [rect] : [])),
    );
    const tolerance = ALIGN_TOLERANCE / flow.current.getZoom();
    return alignDrag(box, others, { tolerance, free: isAltHeld.current });
  };

  const startDragging = (): void => setIsDragging(true);
  const stopDragging = (): void => {
    setIsDragging(false);
    setGuides(UNALIGNED.guides);
  };

  const handleNodesChange: OnNodesChange<FlowNode> = (changes) => {
    const dragged = new Set(isDragging ? changes.getByType('position').map(({ id }) => id) : []);
    const { delta, guides } = align(changes.applyTo(projection.nodes), dragged);
    setGuides(guides);
    setProjection((current) => {
      const shifted = shiftNodes(changes.applyTo(current.nodes), dragged, delta);
      const nodes = withLines(current.content, current.selection, shifted, dragged);
      const edges = toFlowEdges(current.content, current.selection, nodes, current.edges);
      return { ...current, nodes, edges };
    });
    actions.onSelect(changes.getByType('select'));
    // `dragging` is false once, when a drag ends or an arrow key moves the selection.
    const settled = changes
      .getByType('position')
      .flatMap(({ id, position, dragging }) =>
        dragging === false && position
          ? [{ id, position: { x: position.x + delta.x, y: position.y + delta.y } }]
          : [],
      );
    const move = toMove(content, settled);
    if (move) actions.onMove(move.ids, move.delta);
  };

  const handleEdgesChange: OnEdgesChange<FlowEdge> = (changes) => {
    actions.onSelect(changes.getByType('select'));
  };

  // A connection may be dropped anywhere on a node, not only on a handle.
  const handleConnectEnd: OnConnectEnd = (event, { fromNode, toNode }) => {
    const { target } = event;
    const dropped =
      target instanceof Element
        ? target.closest('.react-flow__node')?.getAttribute('data-id')
        : undefined;
    const targetId = toNode?.id ?? dropped;
    if (fromNode && targetId) actions.onConnect(fromNode.id, targetId);
  };

  const handleDragOver = (event: DragEvent): void => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
  };

  const handleDrop = (event: DragEvent): void => {
    event.preventDefault();
    const tool = readDraggedTool(event.dataTransfer);
    if (!tool || !flow.current) return;
    actions.onAdd(
      tool,
      flow.current.screenToFlowPosition(
        { x: event.clientX, y: event.clientY },
        { snapToGrid: false },
      ),
    );
  };

  const context = useMemo<CanvasContextValue>(
    () => ({
      palette,
      measure,
      editing,
      onResize: actions.onResize,
      onSetAttached: actions.onSetAttached,
      onSetOutline: actions.onSetOutline,
      onSetTextFormat: actions.onSetTextFormat,
      onToggleItem: actions.onToggleItem,
      onMoveLineEnd: actions.onMoveLineEnd,
      onFinishEditing: actions.onFinishEditing,
      onCancelEditing: actions.onCancelEditing,
    }),
    [palette, measure, editing, actions],
  );

  return (
    <div
      ref={container}
      className="canvas"
      onPointerMoveCapture={(event) => {
        isAltHeld.current = event.altKey;
      }}
    >
      <CanvasContext value={context}>
        <ReactFlow<FlowNode, FlowEdge>
          nodes={projection.nodes}
          edges={projection.edges}
          nodeTypes={NODE_TYPES}
          edgeTypes={EDGE_TYPES}
          onInit={(instance) => {
            flow.current = instance;
          }}
          onNodesChange={handleNodesChange}
          onEdgesChange={handleEdgesChange}
          onConnectEnd={handleConnectEnd}
          onNodeClick={(event, node) => {
            if (isAddTextSpot(event.target)) actions.onStartEditing(node.id);
          }}
          onNodeDoubleClick={(event, node) => {
            if (!isOnNodeToolbar(event.target)) actions.onStartEditing(node.id);
          }}
          onEdgeClick={(event, edge) => {
            if (isAddTextSpot(event.target)) actions.onStartEditing(edge.id);
          }}
          onEdgeDoubleClick={(_event, edge) => actions.onStartEditing(edge.id)}
          onDragOver={handleDragOver}
          onDrop={handleDrop}
          connectionMode={ConnectionMode.Loose}
          connectionLineType={ConnectionLineType.Straight}
          zIndexMode="manual"
          onNodeDragStart={startDragging}
          onNodeDragStop={stopDragging}
          onSelectionDragStart={startDragging}
          onSelectionDragStop={stopDragging}
          // During a drag, `align` snaps instead: rounding first would miss lines between grid points.
          snapToGrid={!isDragging}
          snapGrid={SNAP_GRID}
          minZoom={0.1}
          maxZoom={4}
          panOnScroll
          panOnDrag={MIDDLE_BUTTON}
          selectionOnDrag
          selectionMode={SelectionMode.Partial}
          selectionKeyCode={null}
          multiSelectionKeyCode="Shift"
          zoomActivationKeyCode={ZOOM_KEYS}
          zoomOnDoubleClick={false}
          deleteKeyCode={null}
          fitView={startsWithNodes}
          fitViewOptions={FIT_OPTIONS}
        >
          <GuideLines guides={guides} />
          <Background gap={GRID * 2} size={2} />
          <Controls showInteractive={false} fitViewOptions={FIT_OPTIONS} />
        </ReactFlow>
      </CanvasContext>
    </div>
  );
}
