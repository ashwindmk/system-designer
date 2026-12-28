import type { ReactElement } from 'react';
import type { JsonNode } from '../../domain/model/diagram';
import type { Size } from '../../domain/model/nodeTypes';
import { fitContent, HEADER_HEIGHT, PADDING, visibleRows } from './contentBlock';
import type { Palette } from './palette';
import { TextLines } from './TextLines';
import { cutText, LINE_HEIGHT, type MeasureText } from './text';

/** SVG viewers collapse ordinary spaces, which would lose the indentation. */
const linesOf = (text: string): readonly string[] =>
  text.split('\n').map((line) => line.replaceAll('\t', '  ').replaceAll(' ', '\u00a0'));

export function fitJson({ label, text }: JsonNode, measure: MeasureText): Size {
  const lines = linesOf(text);
  const widths = lines.map((line) => measure(line, 'mono'));
  // A loop, because a text can have more lines than a function can take arguments.
  const widest = widths.reduce((a, b) => Math.max(a, b), measure(label, 'bold'));
  return fitContent([widest], lines.length, LINE_HEIGHT);
}

interface JsonLinesProps {
  readonly node: JsonNode;
  readonly palette: Palette;
  readonly measure: MeasureText;
}

/** The text below the title. */
export function JsonLines({ node, palette, measure }: JsonLinesProps): ReactElement {
  const { width, height, text } = node;
  const lines = linesOf(text);
  const { shown, hidden } = visibleRows(lines.length, height, LINE_HEIGHT);
  const visible = lines
    .slice(0, shown)
    .map((line) => cutText(line, width - 2 * PADDING, measure, 'mono'));
  return (
    <>
      <TextLines
        lines={visible}
        x={PADDING}
        y={HEADER_HEIGHT + (shown * LINE_HEIGHT) / 2}
        color={palette.text}
        anchor="start"
        font="mono"
      />
      {hidden > 0 && (
        <TextLines
          lines={[`+ ${hidden} more`]}
          x={PADDING}
          y={HEADER_HEIGHT + (shown + 0.5) * LINE_HEIGHT}
          color={palette.mutedText}
          anchor="start"
        />
      )}
    </>
  );
}
