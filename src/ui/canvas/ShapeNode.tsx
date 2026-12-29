import { Handle, type NodeProps, NodeResizer, Position } from '@xyflow/react';
import { memo, type ReactElement } from 'react';
import { MAX_NODE_SIZE } from '../../domain/model/diagram';
import { hasContents, NODE_TYPE_SPECS } from '../../domain/model/nodeTypes';
import { NodeShape } from '../shapes/NodeShape';
import { outlineOf } from '../shapes/outline';
import { AttachButton } from './AttachButton';
import { useCanvasContext } from './CanvasContext';
import { LabelEditor } from './LabelEditor';
import type { FlowNode } from './projection';

const SIDES = [Position.Top, Position.Right, Position.Bottom, Position.Left] as const;

function ShapeNodeView(props: NodeProps<FlowNode>): ReactElement {
  const { id, data, selected } = props;
  const { node } = data;
  const { palette, measure, editing, onResize, onSetAttached, onFinishEditing, onCancelEditing } =
    useCanvasContext();
  const width = props.width ?? node.width;
  const height = props.height ?? node.height;
  const { minSize } = NODE_TYPE_SPECS[node.type];

  return (
    <div
      className="shape"
      data-type={node.type}
      data-outline={outlineOf(node)}
      data-selected={selected}
    >
      <NodeResizer
        isVisible={selected}
        minWidth={minSize.width}
        minHeight={minSize.height}
        maxWidth={MAX_NODE_SIZE}
        maxHeight={MAX_NODE_SIZE}
        onResizeEnd={(_event, { x, y, width, height }) => onResize(id, { x, y, width, height })}
      />
      <svg width={width} height={height} aria-hidden="true">
        <NodeShape node={{ ...node, width, height }} palette={palette} measure={measure} />
      </svg>
      {node.type !== 'text' &&
        SIDES.map((side) => <Handle key={side} id={side} type="source" position={side} />)}
      {node.type === 'boundary' && (
        <AttachButton
          attached={node.attached}
          onChange={(attached) => onSetAttached(id, attached)}
        />
      )}
      {editing === id && !hasContents(node.type) && (
        <div className="shape-label-editor" data-empty={node.label === ''}>
          <LabelEditor label={node.label} onFinish={onFinishEditing} onCancel={onCancelEditing} />
        </div>
      )}
    </div>
  );
}

export const ShapeNode = memo(ShapeNodeView);
