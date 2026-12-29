import type { ReactElement } from 'react';
import type { CodeNode, FormatNode } from '../../domain/model/diagram';
import { LANGUAGE_LABELS } from '../../domain/model/languages';
import type { Size } from '../../domain/model/nodeTypes';
import { fitContent, HEADER_HEIGHT, PADDING, TITLE_GAP, visibleRows } from './contentBlock';
import type { Palette } from './palette';
import { TextLines } from './TextLines';
import { cutText, LINE_HEIGHT, type MeasureText } from './text';

/** SVG viewers collapse ordinary spaces, which would lose the indentation. */
const linesOf = (text: string): readonly string[] =>
  text.split('\n').map((line) => line.replaceAll('\t', '  ').replaceAll(' ', '\u00a0'));

export function fitCode(
  { label, language, text }: CodeNode | FormatNode,
  measure: MeasureText,
): Size {
  const lines = linesOf(text);
  const widths = lines.map((line) => measure(line, 'mono'));
  // A loop, because a text can have more lines than a function can take arguments.
  const title = measure(label, 'bold') + TITLE_GAP + measure(LANGUAGE_LABELS[language]);
  const widest = widths.reduce((a, b) => Math.max(a, b), title);
  return fitContent([widest], lines.length, LINE_HEIGHT);
}

interface CodeLinesProps {
  readonly node: CodeNode | FormatNode;
  readonly palette: Palette;
  readonly measure: MeasureText;
}

/** The text below the title. */
export function CodeLines({ node, palette, measure }: CodeLinesProps): ReactElement {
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
