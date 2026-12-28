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
import type { DiagramContent, NodeId, Point, Rect } from '../../domain/model/diagram';
import { GRID } from '../../domain/model/diagram';
import type { NodeType } from '../../domain/model/nodeTypes';
import { readDraggedType } from '../editor/dragType';
import type { Palette } from '../shapes/palette';
import type { MeasureText } from '../shapes/text';
import { isAddTextSpot } from './AddTextSpot';
import { ArrowEdge } from './ArrowEdge';
import { CanvasContext, type CanvasContextValue } from './CanvasContext';
import {
  type FlowEdge,
  type FlowNode,
  toFlowEdges,
  toFlowNodes,
  toMove,
  withSelection,
} from './projection';
import { ShapeNode } from './ShapeNode';

// Defined once: React Flow re-creates every node when these change identity.
const NODE_TYPES: NodeTypes = { shape: ShapeNode };
const EDGE_TYPES: EdgeTypes = { arrow: ArrowEdge };
const SNAP_GRID: [number, number] = [GRID, GRID];
const MIDDLE_BUTTON = [1];
const ZOOM_KEYS = ['Meta', 'Control'];
const FIT_OPTIONS = { padding: 60, maxZoom: 1 };

export interface CanvasHandle {
  /** Centre of the visible area, in diagram coordinates. */
  viewCentre(): Point;
}

export interface CanvasActions {
  readonly onAdd: (type: NodeType, at: Point) => void;
  readonly onMove: (ids: ReadonlySet<NodeId>, delta: Point) => void;
  readonly onResize: (id: NodeId, rect: Rect) => void;
  readonly onSetAttached: (id: NodeId, attached: boolean) => void;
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
  // Otherwise React Flow waits for the first shape and then jumps to it.
  const [startsWithNodes] = useState(content.nodes.length > 0);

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

  const handleNodesChange: OnNodesChange<FlowNode> = (changes) => {
    setProjection((current) => {
      const nodes = changes.applyTo(current.nodes);
      const edges = toFlowEdges(current.content, current.selection, nodes, current.edges);
      return { ...current, nodes, edges };
    });
    actions.onSelect(changes.getByType('select'));
    // `dragging` is false once, when a drag ends or an arrow key moves the selection.
    const settled = changes
      .getByType('position')
      .flatMap(({ id, position, dragging }) =>
        dragging === false && position ? [{ id, position }] : [],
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
    const type = readDraggedType(event.dataTransfer);
    if (!type || !flow.current) return;
    actions.onAdd(
      type,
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
      onFinishEditing: actions.onFinishEditing,
      onCancelEditing: actions.onCancelEditing,
    }),
    [palette, measure, editing, actions],
  );

  return (
    <div ref={container} className="canvas">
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
          onNodeDoubleClick={(_event, node) => actions.onStartEditing(node.id)}
          onEdgeClick={(event, edge) => {
            if (isAddTextSpot(event.target)) actions.onStartEditing(edge.id);
          }}
          onEdgeDoubleClick={(_event, edge) => actions.onStartEditing(edge.id)}
          onDragOver={handleDragOver}
          onDrop={handleDrop}
          connectionMode={ConnectionMode.Loose}
          connectionLineType={ConnectionLineType.Straight}
          zIndexMode="manual"
          snapToGrid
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
          <Background gap={GRID * 2} size={2} />
          <Controls showInteractive={false} fitViewOptions={FIT_OPTIONS} />
        </ReactFlow>
      </CanvasContext>
    </div>
  );
}
