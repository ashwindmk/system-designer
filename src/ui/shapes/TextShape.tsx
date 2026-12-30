import type { ReactElement } from 'react';
import type { TextNode } from '../../domain/model/diagram';
import type { Size } from '../../domain/model/nodeTypes';
import { readMarkdown } from './markdown';
import { cutLayout, layoutMarkdown, type TextLine } from './markdownLayout';
import type { Palette } from './palette';
import { BASELINE_SHIFT, FONTS, type MeasureText } from './text';

/** A text gets no wider than this by itself. */
const MAX_FITTED_WIDTH = 600;

/** The size of its box while that shows all of the text without breaking a word, or a larger one. */
export function fitText({ label, align, width, height }: TextNode, measure: MeasureText): Size {
  const blocks = readMarkdown(label);
  const layoutIn = (room: number) => layoutMarkdown(blocks, room, align, measure);
  const current = layoutIn(width);
  if (!current.breaksWord && current.height <= height) return { width, height };
  const unbroken = Math.ceil(layoutIn(Number.MAX_SAFE_INTEGER).width);
  const wider = Math.max(width, Math.min(MAX_FITTED_WIDTH, unbroken));
  return { width: wider, height: Math.max(height, layoutIn(wider).height) };
}

const ANCHORS = { left: 'start', center: 'middle', right: 'end' } as const;
const CODE_PADDING = 2;

/** Light backgrounds behind the code in a line. */
function CodeFills({ line, fill }: { line: TextLine; fill: string }): ReactElement[] {
  let end = line.left;
  return line.pieces.flatMap(({ code, width, size }) => {
    const x = end;
    end += width;
    if (!code) return [];
    const height = size * 1.4;
    return (
      <rect
        key={x}
        x={x - CODE_PADDING}
        y={line.top + (line.lineHeight - height) / 2}
        width={width + 2 * CODE_PADDING}
        height={height}
        rx={3}
        fill={fill}
      />
    );
  });
}

interface TextShapeProps {
  readonly node: TextNode;
  readonly palette: Palette;
  readonly measure: MeasureText;
}

export function TextShape({ node, palette, measure }: TextShapeProps): ReactElement {
  const { label, align, width, height } = node;
  const layout = layoutMarkdown(readMarkdown(label), width, align, measure);
  const { lines, truncated, height: used } = cutLayout(layout, { width, height }, measure);
  return (
    <g transform={`translate(0 ${(height - used) / 2})`}>
      {truncated && <title>{label}</title>}
      {lines.map((line) => {
        const baseline = line.top + line.lineHeight / 2 + line.size * BASELINE_SHIFT;
        return (
          <g key={line.top} fill={palette.text} fontFamily={FONTS.normal.family}>
            <CodeFills line={line} fill={palette.codeFill} />
            {line.marker && (
              <text x={line.x - 6} y={baseline} fontSize={line.size} textAnchor="end">
                {line.marker}
              </text>
            )}
            <text x={line.x} y={baseline} fontSize={line.size} textAnchor={ANCHORS[line.align]}>
              {line.pieces.map(({ text, font, size, struck }, index) => (
                <tspan
                  // biome-ignore lint/suspicious/noArrayIndexKey: pieces have no identity and are never reordered
                  key={index}
                  fontFamily={FONTS[font].family}
                  fontSize={size}
                  fontWeight={FONTS[font].weight}
                  fontStyle={FONTS[font].style}
                  textDecoration={struck ? 'line-through' : undefined}
                >
                  {text}
                </tspan>
              ))}
            </text>
          </g>
        );
      })}
    </g>
  );
}
