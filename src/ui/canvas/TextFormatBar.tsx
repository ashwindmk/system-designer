import { NodeToolbar, Position } from '@xyflow/react';
import type { ReactElement } from 'react';
import type { TextAlign, TextNode } from '../../domain/model/diagram';
import { TextFormatControls } from '../editor/TextFormatControls';

interface TextFormatBarProps {
  readonly text: TextNode;
  readonly onChange: (align: TextAlign) => void;
}

/** Shown above a text while it is the only thing selected, in the same size at any zoom. */
export function TextFormatBar({ text, onChange }: TextFormatBarProps): ReactElement {
  return (
    <NodeToolbar position={Position.Top} align="start">
      <fieldset className="outline-buttons" aria-label="Change text">
        <TextFormatControls texts={[text]} onChange={onChange} />
      </fieldset>
    </NodeToolbar>
  );
}
