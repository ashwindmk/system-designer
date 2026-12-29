import { type ReactElement, useMemo } from 'react';
import type { ImageNode, MermaidNode } from '../../domain/model/diagram';
import { NODE_TYPE_SPECS, type Size } from '../../domain/model/nodeTypes';
import { recolour } from './mermaidColours';
import { LIGHT_PALETTE, type Palette } from './palette';
import { TextLines } from './TextLines';
import { LINE_HEIGHT, type MeasureText, type WrappedText, wrapText } from './text';

type PictureNode = ImageNode | MermaidNode;

const MAX_LINES = 3;

/** The text is at the bottom, and the picture fills the rest. */
function layOut(
  { label, width, height }: PictureNode,
  measure: MeasureText,
): { readonly text: WrappedText; readonly pictureHeight: number } {
  const lines = Math.floor((height - NODE_TYPE_SPECS.image.minSize.height) / LINE_HEIGHT);
  const text = wrapText(label, width, Math.min(MAX_LINES, Math.max(1, lines)), measure);
  return { text, pictureHeight: height - text.lines.length * LINE_HEIGHT };
}

/** Room for a picture as large as `before` has, with the text of `node` below it. */
export function fitPicture(node: PictureNode, before: PictureNode, measure: MeasureText): Size {
  const { width } = before;
  const { lines } = wrapText(node.label, width, MAX_LINES, measure);
  const { pictureHeight } = layOut(before, measure);
  return { width, height: pictureHeight + lines.length * LINE_HEIGHT };
}

interface PictureShapeProps {
  readonly node: PictureNode;
  readonly palette: Palette;
  readonly measure: MeasureText;
}

export function PictureShape({ node, palette, measure }: PictureShapeProps): ReactElement {
  const { source, label, width, height } = node;
  const { text, pictureHeight } = layOut(node, measure);
  const isDrawing = node.type === 'mermaid';
  const themed = useMemo(
    () => (isDrawing ? recolour(source, palette) : null),
    [isDrawing, source, palette],
  );
  return (
    <g>
      {text.truncated && <title>{label}</title>}
      {isDrawing && !themed && (
        // Colours of its own are made for a light background.
        <rect width={width} height={pictureHeight} rx={8} fill={LIGHT_PALETTE.surface} />
      )}
      <image
        href={themed ?? source}
        width={width}
        height={pictureHeight}
        preserveAspectRatio="xMidYMid meet"
      />
      {label !== '' && (
        <TextLines
          lines={text.lines}
          x={width / 2}
          y={(pictureHeight + height) / 2}
          color={palette.text}
        />
      )}
    </g>
  );
}
