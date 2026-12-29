import type { ReactElement } from 'react';
import type { TextNode, TextStyle } from '../../domain/model/diagram';
import type { Size } from '../../domain/model/nodeTypes';
import type { Palette } from './palette';
import { TextLines } from './TextLines';
import { FONT_SIZE, type Font, LINE_HEIGHT, type MeasureText, wrapText } from './text';

interface TextLook {
  readonly font: Font;
  readonly size: number;
  readonly lineHeight: number;
}

export const TEXT_LOOKS: Readonly<Record<TextStyle, TextLook>> = {
  regular: { font: 'normal', size: FONT_SIZE, lineHeight: LINE_HEIGHT },
  h1: { font: 'bold', size: 32, lineHeight: 40 },
  h2: { font: 'bold', size: 26, lineHeight: 34 },
  h3: { font: 'bold', size: 22, lineHeight: 28 },
  h4: { font: 'bold', size: 18, lineHeight: 24 },
  h5: { font: 'bold', size: 16, lineHeight: 22 },
};

/** A text gets no wider than this by itself. */
const MAX_FITTED_WIDTH = 600;

const measureIn =
  ({ font, size }: TextLook, measure: MeasureText): MeasureText =>
  (text) =>
    measure(text, font, size);

/** The size of its box while that shows all of the text without breaking a word, or a larger one. */
export function fitText({ label, style, width, height }: TextNode, measure: MeasureText): Size {
  const look = TEXT_LOOKS[style];
  const measureText = measureIn(look, measure);
  const heightAt = (room: number): number =>
    wrapText(label, room, Number.POSITIVE_INFINITY, measureText).lines.length * look.lineHeight;
  const words = label.split(/\s+/);
  if (words.every((word) => measureText(word) <= width) && heightAt(width) <= height) {
    return { width, height };
  }
  const oneLine = Math.ceil(measureText(words.join(' ')));
  const wider = Math.max(width, Math.min(MAX_FITTED_WIDTH, oneLine));
  return { width: wider, height: Math.max(height, heightAt(wider)) };
}

const ANCHORS = {
  left: { anchor: 'start', share: 0 },
  center: { anchor: 'middle', share: 0.5 },
  right: { anchor: 'end', share: 1 },
} as const;

interface TextShapeProps {
  readonly node: TextNode;
  readonly palette: Palette;
  readonly measure: MeasureText;
}

export function TextShape({ node, palette, measure }: TextShapeProps): ReactElement {
  const { label, width, height } = node;
  const look = TEXT_LOOKS[node.style];
  const { anchor, share } = ANCHORS[node.align];
  const fits = Math.max(1, Math.floor(height / look.lineHeight));
  const text = wrapText(label, width, fits, measureIn(look, measure));
  return (
    <g>
      {text.truncated && <title>{label}</title>}
      <TextLines
        lines={text.lines}
        x={width * share}
        y={height / 2}
        color={palette.text}
        anchor={anchor}
        {...look}
      />
    </g>
  );
}
