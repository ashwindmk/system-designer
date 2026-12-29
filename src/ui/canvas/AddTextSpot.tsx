import type { ReactElement } from 'react';
import type { Point } from '../../domain/model/diagram';
import type { Palette } from '../shapes/palette';
import { TextLines } from '../shapes/TextLines';
import { LINE_HEIGHT, type MeasureText } from '../shapes/text';

const CLASS_NAME = 'add-text-spot';
const TEXT = 'Add text';

/** Clicks reach the canvas as clicks on the arrow or line, so the canvas checks where they landed. */
export const isAddTextSpot = (target: EventTarget): boolean =>
  target instanceof Element && target.closest(`.${CLASS_NAME}`) !== null;

interface AddTextSpotProps {
  readonly at: Point;
  readonly palette: Palette;
  readonly measure: MeasureText;
}

/** Marks where the text of an arrow or line goes. CSS shows it while that is hovered or selected. */
export function AddTextSpot({ at, palette, measure }: AddTextSpotProps): ReactElement {
  const width = measure(TEXT) + 16;
  const height = LINE_HEIGHT + 4;
  return (
    <g className={CLASS_NAME}>
      <rect
        x={at.x - width / 2}
        y={at.y - height / 2}
        width={width}
        height={height}
        rx={4}
        fill={palette.canvas}
        stroke={palette.icons.service}
        strokeDasharray="3 3"
      />
      <TextLines lines={[TEXT]} x={at.x} y={at.y} color={palette.icons.service} />
    </g>
  );
}
