import { EdgeLabelRenderer, type EdgeProps } from '@xyflow/react';
import { memo, type ReactElement } from 'react';
import { ArrowShape, linePath } from '../shapes/ArrowShape';
import { AddTextSpot } from './AddTextSpot';
import { useCanvasContext } from './CanvasContext';
import { LabelEditor } from './LabelEditor';
import type { FlowEdge } from './projection';

function ArrowEdgeView(props: EdgeProps<FlowEdge>): ReactElement | null {
  const { id, data, selected } = props;
  const { palette, measure, editing, onFinishEditing, onCancelEditing } = useCanvasContext();
  if (!data) return null;

  const { arrow, route } = data;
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
      {arrow.label === '' && editing !== id && (
        <AddTextSpot at={route.labelAt} palette={palette} measure={measure} />
      )}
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
