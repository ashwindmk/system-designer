import type { ReactElement } from 'react';
import type { CodeNode, FormatNode } from '../../domain/model/diagram';
import { LANGUAGE_LABELS } from '../../domain/model/languages';
import type { Size } from '../../domain/model/nodeTypes';
import { fitContent, HEADER_HEIGHT, PADDING, TITLE_GAP, visibleRows } from './contentBlock';
import { highlight, type Token } from './highlight';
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

/** The parts of a line, shortened together to the given width. */
function cutTokens(
  tokens: readonly Token[],
  maxWidth: number,
  measure: MeasureText,
): readonly Token[] {
  const line = tokens.map(({ text }) => text).join('');
  const cut = cutText(line, maxWidth, measure, 'mono');
  if (cut === line) return tokens;
  let room = cut.length;
  const kept = tokens.flatMap(({ kind, text }) => {
    const part = text.slice(0, Math.max(0, room - 1));
    room -= part.length;
    return part === '' ? [] : [{ kind, text: part }];
  });
  return [...kept, { kind: 'plain', text: cut.slice(-1) }];
}

/** The text below the title. */
export function CodeLines({ node, palette, measure }: CodeLinesProps): ReactElement {
  const { width, height, language, text } = node;
  const lines = linesOf(text);
  const { shown, hidden } = visibleRows(lines.length, height, LINE_HEIGHT);
  const visible = highlight(lines.slice(0, shown).join('\n'), language).map((line) =>
    cutTokens(line, width - 2 * PADDING, measure).map(({ kind, text: part }, index) => (
      // biome-ignore lint/suspicious/noArrayIndexKey: parts have no identity and no state
      <tspan key={index} fill={palette.code[kind]}>
        {part}
      </tspan>
    )),
  );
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
