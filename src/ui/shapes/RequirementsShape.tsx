import type { ReactElement } from 'react';
import type { Requirement, RequirementsNode } from '../../domain/model/diagram';
import type { Size } from '../../domain/model/nodeTypes';
import { BOTTOM_PADDING, HEADER_HEIGHT, MAX_FIT_ROWS, PADDING, roundUp } from './contentBlock';
import type { Palette } from './palette';
import { TextLines } from './TextLines';
import { LINE_HEIGHT, type MeasureText, wrapText } from './text';

export const CHECKBOX_SIZE = 14;
const GAP = 8;
/** Between items. */
const ITEM_GAP = 8;

export interface PlacedItem {
  readonly item: Requirement;
  /** Counted from 0. */
  readonly index: number;
  readonly lines: readonly string[];
  /** Vertical centre of the first line, which the checkbox is beside. */
  readonly middle: number;
}

interface Layout {
  readonly shown: readonly PlacedItem[];
  readonly hidden: number;
  /** Left edge of the item texts, which line up. */
  readonly textLeft: number;
  /** Bottom of the shown items. */
  readonly bottom: number;
}

const numberOf = (index: number): string => `${index + 1}.`;

function wrapItems({ items, width }: RequirementsNode, measure: MeasureText) {
  const textLeft =
    PADDING + CHECKBOX_SIZE + GAP + measure(numberOf(Math.max(0, items.length - 1))) + GAP;
  const lines = items.map(
    ({ text }) =>
      wrapText(text, width - textLeft - PADDING, Number.POSITIVE_INFINITY, measure).lines,
  );
  return { textLeft, lines };
}

const heightOf = (lines: readonly string[]): number =>
  Math.max(1, lines.length) * LINE_HEIGHT + ITEM_GAP;

/** Where each item goes. When some do not fit, a line is kept free to say how many. */
export function layOutItems(node: RequirementsNode, measure: MeasureText): Layout {
  const { textLeft, lines } = wrapItems(node, measure);
  const room = node.height - HEADER_HEIGHT - BOTTOM_PADDING;
  const total = lines.reduce((sum, item) => sum + heightOf(item), 0);
  const limit = total <= room ? room : room - LINE_HEIGHT;
  const shown: PlacedItem[] = [];
  let used = 0;
  for (const [index, item] of node.items.entries()) {
    const own = lines[index] ?? [];
    if (used + heightOf(own) > limit) break;
    const middle = HEADER_HEIGHT + used + (ITEM_GAP + LINE_HEIGHT) / 2;
    shown.push({ item, index, lines: own, middle });
    used += heightOf(own);
  }
  return {
    shown,
    hidden: node.items.length - shown.length,
    textLeft,
    bottom: HEADER_HEIGHT + used,
  };
}

/** Grows in height only: the text wraps to the width the user chose. */
export function fitRequirements(node: RequirementsNode, measure: MeasureText): Size {
  const heights = wrapItems(node, measure).lines.map(heightOf);
  const content = heights.reduce((sum, height) => sum + height, 0);
  return {
    width: node.width,
    height: roundUp(HEADER_HEIGHT + Math.min(content, MAX_FIT_ROWS * LINE_HEIGHT) + BOTTOM_PADDING),
  };
}

interface RequirementItemsProps {
  readonly node: RequirementsNode;
  readonly palette: Palette;
  readonly measure: MeasureText;
}

/** The list below the title. */
export function RequirementItems(props: RequirementItemsProps): ReactElement {
  const { node, palette, measure } = props;
  const { shown, hidden, textLeft, bottom } = layOutItems(node, measure);
  return (
    <>
      {shown.map(({ item, index, lines, middle }) => {
        const top = middle - CHECKBOX_SIZE / 2;
        const color = item.done ? palette.mutedText : palette.text;
        return (
          <g key={index}>
            <rect
              x={PADDING + 0.75}
              y={top + 0.75}
              width={CHECKBOX_SIZE - 1.5}
              height={CHECKBOX_SIZE - 1.5}
              rx={3}
              fill={item.done ? palette.icons.requirements : palette.surface}
              stroke={item.done ? palette.icons.requirements : palette.outline}
              strokeWidth={1.5}
            />
            {item.done && (
              <path
                d={`M${PADDING + 3.5} ${top + 7.2}l2.5 2.5l4.5 -5`}
                fill="none"
                stroke={palette.surface}
                strokeWidth={1.75}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
            <TextLines
              lines={[numberOf(index)]}
              x={textLeft - GAP}
              y={middle}
              color={palette.mutedText}
              anchor="end"
            />
            <TextLines
              lines={lines}
              x={textLeft}
              y={middle + ((lines.length - 1) * LINE_HEIGHT) / 2}
              color={color}
              anchor="start"
            />
          </g>
        );
      })}
      {hidden > 0 && (
        <TextLines
          lines={[`+ ${hidden} more`]}
          x={PADDING}
          y={bottom + LINE_HEIGHT / 2}
          color={palette.mutedText}
          anchor="start"
        />
      )}
    </>
  );
}
