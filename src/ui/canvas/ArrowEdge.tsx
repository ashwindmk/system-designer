import {
  EdgeLabelRenderer,
  type EdgeProps,
  type InternalNode,
  useInternalNode,
} from '@xyflow/react';
import { memo, type ReactElement } from 'react';
import type { Rect } from '../../domain/model/diagram';
import { ArrowShape, linePath } from '../shapes/ArrowShape';
import { routeArrow } from '../shapes/routeArrow';
import { useCanvasContext } from './CanvasContext';
import { LabelEditor } from './LabelEditor';
import type { FlowEdge } from './projection';

const toRect = (node: InternalNode): Rect => ({
  ...node.internals.positionAbsolute,
  width: node.width ?? node.measured.width ?? 0,
  height: node.height ?? node.measured.height ?? 0,
});

function ArrowEdgeView(props: EdgeProps<FlowEdge>): ReactElement | null {
  const { id, source, target, data, selected } = props;
  const { palette, measure, editing, onFinishEditing, onCancelEditing } = useCanvasContext();
  // Live positions, so the arrow follows its nodes during a drag.
  const from = useInternalNode(source);
  const to = useInternalNode(target);
  if (!from || !to || !data) return null;

  const { arrow, offset } = data;
  const route = routeArrow(toRect(from), toRect(to), offset);
  const { x, y } = route.labelAt;
  return (
    <>
      <path className="arrow-hit-area" d={linePath(route.points)} />
      <ArrowShape
        label={arrow.label}
        line={arrow.line}
        direction={arrow.direction}
        route={route}
        palette={palette}
        measure={measure}
        {...(selected && { color: palette.icons.service })}
      />
      {editing === id && (
        <EdgeLabelRenderer>
          <div
            className="arrow-label-editor nodrag nopan"
            style={{ transform: `translate(-50%, -50%) translate(${x}px, ${y}px)` }}
          >
            <LabelEditor
              label={arrow.label}
              onFinish={onFinishEditing}
              onCancel={onCancelEditing}
            />
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
}

export const ArrowEdge = memo(ArrowEdgeView);
