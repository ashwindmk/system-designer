import { createContext, useContext } from 'react';
import type { TextFormat } from '../../domain/edit/details';
import type { LineEnd, LineId, NodeId, Outline, Rect } from '../../domain/model/diagram';
import type { Palette } from '../shapes/palette';
import type { MeasureText } from '../shapes/text';

/** What nodes and arrows need from the canvas around them. Must keep its identity between renders. */
export interface CanvasContextValue {
  readonly palette: Palette;
  readonly measure: MeasureText;
  readonly editing: string | null;
  readonly onResize: (id: NodeId, rect: Rect) => void;
  readonly onSetAttached: (id: NodeId, attached: boolean) => void;
  readonly onSetOutline: (outline: Outline) => void;
  readonly onSetTextFormat: (format: TextFormat) => void;
  readonly onToggleItem: (id: NodeId, index: number) => void;
  readonly onMoveLineEnd: (id: LineId, which: 'start' | 'end', to: LineEnd) => void;
  readonly onFinishEditing: (label: string) => void;
  readonly onCancelEditing: () => void;
}

export const CanvasContext = createContext<CanvasContextValue | null>(null);

export function useCanvasContext(): CanvasContextValue {
  const value = useContext(CanvasContext);
  if (!value) throw new Error('CanvasContext is missing');
  return value;
}
