import { GRID } from '../../domain/model/diagram';
import type { Size } from '../../domain/model/nodeTypes';

// Shared by shapes that list rows under a title.

export const HEADER_HEIGHT = 32;
export const PADDING = 10;
/** Between a title and what is written at its right. */
export const TITLE_GAP = 12;
export const BOTTOM_PADDING = 6;
/** A block does not grow beyond these by itself. */
const MAX_FIT_WIDTH = 600;
export const MAX_FIT_ROWS = 60;

export const roundUp = (value: number): number => Math.ceil(value / GRID) * GRID;

/** The size that shows rows of the given widths, up to a limit. */
export function fitContent(widths: readonly number[], rows: number, rowHeight: number): Size {
  return {
    width: roundUp(Math.min(MAX_FIT_WIDTH, Math.max(...widths) + 2 * PADDING)),
    height: roundUp(HEADER_HEIGHT + Math.min(rows, MAX_FIT_ROWS) * rowHeight + BOTTOM_PADDING),
  };
}

/** How many rows to draw. When some do not fit, one line is kept free to say how many. */
export function visibleRows(
  rows: number,
  height: number,
  rowHeight: number,
): { readonly shown: number; readonly hidden: number } {
  const fits = Math.floor((height - HEADER_HEIGHT - BOTTOM_PADDING) / rowHeight);
  if (rows <= fits) return { shown: rows, hidden: 0 };
  const shown = Math.max(0, fits - 1);
  return { shown, hidden: rows - shown };
}
