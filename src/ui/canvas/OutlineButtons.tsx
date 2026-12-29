import { NodeToolbar, Position } from '@xyflow/react';
import type { ReactElement } from 'react';
import { OUTLINES, type Outline } from '../../domain/model/diagram';
import { toolLabel } from '../../domain/model/tools';
import { TOOL_ICONS } from '../shapes/toolIcons';

interface OutlineButtonsProps {
  readonly outline: Outline;
  readonly onChange: (outline: Outline) => void;
}

/** Shown above a boundary while it is the only thing selected, in the same size at any zoom. */
export function OutlineButtons({ outline, onChange }: OutlineButtonsProps): ReactElement {
  return (
    <NodeToolbar position={Position.Top} align="start">
      <fieldset className="outline-buttons" aria-label="Boundary shape">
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
              {toolLabel(option)}
            </button>
          );
        })}
      </fieldset>
    </NodeToolbar>
  );
}
