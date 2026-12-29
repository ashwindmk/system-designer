import type { ReactElement, ReactNode } from 'react';
import { FONT_SIZE, FONTS, type Font, LINE_HEIGHT } from './text';

interface TextLinesProps {
  readonly lines: readonly ReactNode[];
  readonly x: number;
  /** Vertical centre of the whole block. */
  readonly y: number;
  readonly color: string;
  readonly anchor?: 'start' | 'middle' | 'end';
  readonly font?: Font;
}

// Places the baseline so that letters look centred, without relying on
// dominant-baseline, which image and PDF viewers support unevenly.
const BASELINE_SHIFT = FONT_SIZE * 0.35;

export function TextLines(props: TextLinesProps): ReactElement {
  const { lines, x, y, color, anchor = 'middle', font = 'normal' } = props;
  const { family, weight } = FONTS[font];
  const firstLine = y - ((lines.length - 1) * LINE_HEIGHT) / 2 + BASELINE_SHIFT;
  return (
    <text
      fill={color}
      fontFamily={family}
      fontSize={FONT_SIZE}
      fontWeight={weight}
      textAnchor={anchor}
    >
      {lines.map((line, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: lines have no identity and are never reordered
        <tspan key={index} x={x} y={firstLine + index * LINE_HEIGHT}>
          {line}
        </tspan>
      ))}
    </text>
  );
}
