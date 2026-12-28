import type { ReactElement } from 'react';
import type { ColumnKey, TableNode } from '../../domain/model/diagram';
import type { Size } from '../../domain/model/nodeTypes';
import { fitContent, HEADER_HEIGHT, PADDING, visibleRows } from './contentBlock';
import type { Palette } from './palette';
import { TextLines } from './TextLines';
import { cutText, type MeasureText } from './text';

const ROW_HEIGHT = 22;
const GAP = 12;
const KEY_TEXT: Readonly<Record<ColumnKey, string>> = {
  none: '',
  primary: 'PK',
  foreign: 'FK',
  both: 'PK FK',
};

/** Width of the key markers, or none when no column has one. */
function keyWidth({ columns }: TableNode, measure: MeasureText): number {
  const widest = Math.max(0, ...columns.map(({ key }) => measure(KEY_TEXT[key])));
  return widest === 0 ? 0 : widest + GAP;
}

export function fitTable(node: TableNode, measure: MeasureText): Size {
  const keys = keyWidth(node, measure);
  const widths = node.columns.map(
    ({ name, dataType }) => keys + measure(name) + (dataType ? GAP + measure(dataType) : 0),
  );
  return fitContent([measure(node.label, 'bold'), ...widths], node.columns.length, ROW_HEIGHT);
}

interface TableShapeProps {
  readonly node: TableNode;
  readonly palette: Palette;
  readonly measure: MeasureText;
}

/** The rows below the title. */
export function TableRows({ node, palette, measure }: TableShapeProps): ReactElement {
  const { width, height, columns } = node;
  const keys = keyWidth(node, measure);
  const room = width - 2 * PADDING - keys;
  const { shown, hidden } = visibleRows(columns.length, height, ROW_HEIGHT);
  const middleOf = (row: number): number => HEADER_HEIGHT + (row + 0.5) * ROW_HEIGHT;

  return (
    <>
      {columns.slice(0, shown).map(({ name, dataType, key }, row) => {
        // The type gives way first, but keeps up to 40% of the row.
        const typeRoom = Math.max(room * 0.4, room - measure(name) - GAP);
        const typeText = cutText(dataType, typeRoom, measure);
        const nameRoom = room - (typeText ? measure(typeText) + GAP : 0);
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: rows are redrawn whole and hold no state
          <g key={row}>
            <TextLines
              lines={[KEY_TEXT[key]]}
              x={PADDING}
              y={middleOf(row)}
              color={palette.icons.table}
              anchor="start"
            />
            <TextLines
              lines={[cutText(name, nameRoom, measure)]}
              x={PADDING + keys}
              y={middleOf(row)}
              color={palette.text}
              anchor="start"
            />
            <TextLines
              lines={[typeText]}
              x={width - PADDING}
              y={middleOf(row)}
              color={palette.mutedText}
              anchor="end"
            />
          </g>
        );
      })}
      {hidden > 0 && (
        <TextLines
          lines={[`+ ${hidden} more`]}
          x={PADDING}
          y={middleOf(shown)}
          color={palette.mutedText}
          anchor="start"
        />
      )}
    </>
  );
}
