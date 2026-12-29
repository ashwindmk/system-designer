import { type NodeProps, useReactFlow } from '@xyflow/react';
import { memo, type PointerEvent, type ReactElement, useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { freeAt } from '../../domain/edit/lineEnds';
import { type LineEnd, type Point, snap } from '../../domain/model/diagram';
import { ConnectorShape, linePath } from '../shapes/ArrowShape';
import { Frame } from '../shapes/NodeShape';
import { outlineOf } from '../shapes/outline';
import { AddTextSpot } from './AddTextSpot';
import { useCanvasContext } from './CanvasContext';
import { LabelEditor } from './LabelEditor';
import type { FlowNode, LineFlowNode } from './projection';
import { shapesOf } from './projection';
import { type Spot, stickTo } from './stickTo';

/** In screen pixels. */
const STICK_TOLERANCE = 10;
const ENDS = ['start', 'end'] as const;
type Which = (typeof ENDS)[number];

/** The end being dragged, with its place in diagram coordinates. */
interface DraggedEnd {
  readonly which: Which;
  readonly at: Point;
  readonly end: LineEnd;
  readonly spot: Spot | null;
}

function LineNodeView(props: NodeProps<LineFlowNode>): ReactElement {
  const { id, data, selected, positionAbsoluteX, positionAbsoluteY } = props;
  const { palette, measure, editing, onMoveLineEnd, onFinishEditing, onCancelEditing } =
    useCanvasContext();
  const flow = useReactFlow<FlowNode>();
  const [dragged, setDragged] = useState<DraggedEnd | null>(null);
  const isDragging = dragged !== null;

  useEffect(() => {
    if (!isDragging) return;
    const cancel = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setDragged(null);
    };
    window.addEventListener('keydown', cancel);
    return () => window.removeEventListener('keydown', cancel);
  }, [isDragging]);

  const { line } = data;
  const inBox = ({ x, y }: Point): Point => ({
    x: x - positionAbsoluteX,
    y: y - positionAbsoluteY,
  });
  const pointOf = (which: Which): Point =>
    dragged?.which === which ? inBox(dragged.at) : data[which];
  const points = [pointOf('start'), pointOf('end')] as const;
  const [start, end] = points;
  const labelAt = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };

  const drag = (event: PointerEvent, which: Which): void => {
    const pointer = { x: event.clientX, y: event.clientY };
    const at = flow.screenToFlowPosition(pointer, { snapToGrid: false });
    const nodes = shapesOf(flow.getNodes()).map(({ data }) => data.node);
    const spot = event.altKey ? null : stickTo(at, nodes, STICK_TOLERANCE / flow.getZoom());
    const round = event.altKey ? Math.round : snap;
    const free = { x: round(at.x), y: round(at.y) };
    // At once, or a release right after this move would still see the place before it.
    flushSync(() => {
      setDragged({ which, at: spot?.at ?? free, end: spot?.end ?? freeAt(free), spot });
    });
  };

  const target = dragged?.spot?.node;
  const targetAt = target && inBox(target);
  return (
    <>
      <svg className="line-shape" aria-hidden="true">
        <path className="arrow-hit-area" d={linePath(points)} />
        <ConnectorShape
          label={line.label}
          line={line.line}
          heads={line.heads}
          route={{ points, labelAt }}
          palette={palette}
          measure={measure}
          {...(selected && { color: palette.icons.service })}
        />
        {line.label === '' && editing !== id && !isDragging && (
          <AddTextSpot at={labelAt} palette={palette} measure={measure} />
        )}
        {target && targetAt && (
          <g className="stick-target" transform={`translate(${targetAt.x} ${targetAt.y})`}>
            <Frame
              outline={outlineOf(target)}
              width={target.width}
              height={target.height}
              radius={8}
              fill="none"
              stroke={palette.icons.service}
            />
          </g>
        )}
      </svg>
      {selected &&
        ENDS.map((which) => (
          <div
            key={which}
            className="line-end nodrag nopan"
            data-end={which}
            style={{ left: pointOf(which).x, top: pointOf(which).y }}
            onPointerDown={(event) => {
              if (event.button !== 0) return;
              event.currentTarget.setPointerCapture(event.pointerId);
              setDragged({
                which,
                at: { x: data[which].x + positionAbsoluteX, y: data[which].y + positionAbsoluteY },
                end: line[which],
                spot: null,
              });
            }}
            onPointerMove={(event) => {
              if (dragged?.which === which) drag(event, which);
            }}
            onPointerUp={() => {
              if (dragged?.which !== which) return;
              setDragged(null);
              onMoveLineEnd(id, which, dragged.end);
            }}
            onPointerCancel={() => setDragged(null)}
          />
        ))}
      {editing === id && (
        <div
          className="arrow-label-editor nodrag nopan"
          style={{ transform: `translate(-50%, -50%) translate(${labelAt.x}px, ${labelAt.y}px)` }}
        >
          <LabelEditor label={line.label} onFinish={onFinishEditing} onCancel={onCancelEditing} />
        </div>
      )}
    </>
  );
}

export const LineNode = memo(LineNodeView);
