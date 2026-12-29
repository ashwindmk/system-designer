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
  readonly size?: number;
  readonly lineHeight?: number;
}

// Places the baseline so that letters look centred, without relying on
// dominant-baseline, which image and PDF viewers support unevenly.
const BASELINE_SHIFT = 0.35;

export function TextLines(props: TextLinesProps): ReactElement {
  const { lines, x, y, color, anchor = 'middle', font = 'normal' } = props;
  const { size = FONT_SIZE, lineHeight = LINE_HEIGHT } = props;
  const { family, weight } = FONTS[font];
  const firstLine = y - ((lines.length - 1) * lineHeight) / 2 + size * BASELINE_SHIFT;
  return (
    <text fill={color} fontFamily={family} fontSize={size} fontWeight={weight} textAnchor={anchor}>
      {lines.map((line, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: lines have no identity and are never reordered
        <tspan key={index} x={x} y={firstLine + index * lineHeight}>
          {line}
        </tspan>
      ))}
    </text>
  );
}
