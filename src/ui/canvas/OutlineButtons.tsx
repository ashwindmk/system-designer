import { NodeToolbar, Position } from '@xyflow/react';
import type { ReactElement } from 'react';
import { OUTLINES, type Outline } from '../../domain/model/diagram';
import { NODE_TYPE_SPECS } from '../../domain/model/nodeTypes';
import { TOOL_ICONS } from '../shapes/toolIcons';

interface OutlineButtonsProps {
  readonly outline: Outline;
  readonly onChange: (outline: Outline) => void;
}

/** Shown above a node while it is the only thing selected, in the same size at any zoom. */
export function OutlineButtons({ outline, onChange }: OutlineButtonsProps): ReactElement {
  return (
    <NodeToolbar position={Position.Top} align="start">
      <fieldset className="outline-buttons" aria-label="Change shape">
        {OUTLINES.map((option) => {
          const Icon = TOOL_ICONS[option];
          return (
            <button
              key={option}
              type="button"
              className="button"
              aria-pressed={option === outline}
              onClick={() => onChange(option)}
            >
              <Icon size={16} aria-hidden="true" />
              {NODE_TYPE_SPECS[option].label}
            </button>
          );
        })}
      </fieldset>
    </NodeToolbar>
  );
}
