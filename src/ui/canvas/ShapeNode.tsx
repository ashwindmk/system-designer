import { Handle, type NodeProps, NodeResizer, Position } from '@xyflow/react';
import { type CSSProperties, memo, type ReactElement } from 'react';
import { MAX_NODE_SIZE, outlineChoice, type TextNode } from '../../domain/model/diagram';
import { hasContents, NODE_TYPE_SPECS } from '../../domain/model/nodeTypes';
import { NodeShape } from '../shapes/NodeShape';
import { outlineOf } from '../shapes/outline';
import { TEXT_LOOKS } from '../shapes/TextShape';
import { FONTS } from '../shapes/text';
import { AttachButton } from './AttachButton';
import { useCanvasContext } from './CanvasContext';
import { ItemCheckboxes } from './ItemCheckboxes';
import { LabelEditor } from './LabelEditor';
import { OutlineButtons } from './OutlineButtons';
import type { ShapeFlowNode } from './projection';
import { TextFormatBar } from './TextFormatBar';

const SIDES = [Position.Top, Position.Right, Position.Bottom, Position.Left] as const;

/** Makes the field of a text look like the text. */
function editorStyle({ style, align }: TextNode): CSSProperties {
  const { font, size, lineHeight } = TEXT_LOOKS[style];
  return {
    fontSize: size,
    fontWeight: FONTS[font].weight,
    lineHeight: `${lineHeight}px`,
    textAlign: align,
  };
}

function ShapeNodeView(props: NodeProps<ShapeFlowNode>): ReactElement {
  const { id, data, selected } = props;
  const { node } = data;
  const context = useCanvasContext();
  const { palette, measure, editing, onResize, onSetAttached, onToggleItem } = context;
  const width = props.width ?? node.width;
  const height = props.height ?? node.height;
  const outline = outlineChoice(node);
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
        keepAspectRatio={'source' in node}
        onResizeEnd={(_event, { x, y, width, height }) => onResize(id, { x, y, width, height })}
      />
      <svg width={width} height={height} aria-hidden="true">
        <NodeShape node={{ ...node, width, height }} palette={palette} measure={measure} />
      </svg>
      {node.type !== 'text' &&
        SIDES.map((side) => <Handle key={side} id={side} type="source" position={side} />)}
      {node.type === 'requirements' && (
        <ItemCheckboxes
          node={{ ...node, width, height }}
          measure={measure}
          onToggle={(index) => onToggleItem(id, index)}
        />
      )}
      {node.type === 'boundary' && (
        <AttachButton
          attached={node.attached}
          onChange={(attached) => onSetAttached(id, attached)}
        />
      )}
      {outline && <OutlineButtons outline={outline} onChange={context.onSetOutline} />}
      {node.type === 'text' && <TextFormatBar text={node} onChange={context.onSetTextFormat} />}
      {editing === id && !hasContents(node.type) && (
        <div className="shape-label-editor" data-empty={node.label === ''}>
          <LabelEditor
            label={node.label}
            style={node.type === 'text' ? editorStyle(node) : undefined}
            onFinish={context.onFinishEditing}
            onCancel={context.onCancelEditing}
          />
        </div>
      )}
    </div>
  );
}

export const ShapeNode = memo(ShapeNodeView);
