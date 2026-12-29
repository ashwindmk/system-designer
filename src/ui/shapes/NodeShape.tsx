import type { ReactElement } from 'react';
import type { DiagramNode } from '../../domain/model/diagram';
import { LANGUAGE_LABELS } from '../../domain/model/languages';
import { CodeLines } from './CodeShape';
import { HEADER_HEIGHT, PADDING, TITLE_GAP } from './contentBlock';
import { IconShape } from './IconShape';
import { NODE_ICONS } from './nodeIcons';
import type { Palette } from './palette';
import { TableRows } from './TableShape';
import { TextLines } from './TextLines';
import { cutText, LINE_HEIGHT, type MeasureText, wrapText } from './text';

const ICON_SIZE = 22;
/** Kept free at the right of a boundary's title for the canvas's attach button. */
const ATTACH_BUTTON_SPACE = 40;

interface NodeShapeProps {
  readonly node: DiagramNode;
  readonly palette: Palette;
  readonly measure: MeasureText;
}

/** Draws a node with its top-left corner at the origin. */
export function NodeShape({ node, palette, measure }: NodeShapeProps): ReactElement {
  const { type, label, width, height } = node;
  const Icon = NODE_ICONS[type];

  if (type === 'text') {
    const fits = Math.max(1, Math.floor(height / LINE_HEIGHT));
    const text = wrapText(label, width, fits, measure);
    return (
      <g>
        {text.truncated && <title>{label}</title>}
        <TextLines lines={text.lines} x={width / 2} y={height / 2} color={palette.text} />
      </g>
    );
  }

  if (type === 'icon') return <IconShape node={node} palette={palette} measure={measure} />;

  if (type === 'table' || type === 'format' || type === 'code') {
    const language = type === 'table' ? '' : LANGUAGE_LABELS[node.language];
    const languageRoom = language === '' ? 0 : measure(language) + TITLE_GAP;
    const title = cutText(label, width - 2 * PADDING - languageRoom, measure, 'bold');
    return (
      <g>
        {title !== label && <title>{label}</title>}
        <rect
          x={0.75}
          y={0.75}
          width={width - 1.5}
          height={height - 1.5}
          rx={8}
          fill={palette.surface}
          stroke={palette.outline}
          strokeWidth={1.5}
        />
        <TextLines
          lines={[title]}
          x={PADDING}
          y={HEADER_HEIGHT / 2}
          color={palette.text}
          anchor="start"
          font="bold"
        />
        {language && (
          <TextLines
            lines={[language]}
            x={width - PADDING}
            y={HEADER_HEIGHT / 2}
            color={palette.mutedText}
            anchor="end"
          />
        )}
        <path
          d={`M0.75 ${HEADER_HEIGHT - 1}H${width - 0.75}`}
          stroke={palette.outline}
          strokeWidth={1}
        />
        {type === 'table' ? (
          <TableRows node={node} palette={palette} measure={measure} />
        ) : (
          <CodeLines node={node} palette={palette} measure={measure} />
        )}
      </g>
    );
  }

  if (type === 'boundary') {
    const iconSize = 16;
    const textLeft = PADDING + iconSize + 6;
    const text = wrapText(label, width - textLeft - ATTACH_BUTTON_SPACE, 1, measure);
    return (
      <g>
        {text.truncated && <title>{label}</title>}
        <rect
          x={0.75}
          y={0.75}
          width={width - 1.5}
          height={height - 1.5}
          rx={10}
          fill={palette.boundaryFill}
          stroke={palette.boundaryOutline}
          strokeWidth={1.5}
          strokeDasharray="6 4"
        />
        <Icon
          x={PADDING}
          y={PADDING}
          width={iconSize}
          height={iconSize}
          color={palette.icons[type]}
        />
        <TextLines
          lines={text.lines}
          x={textLeft}
          y={PADDING + iconSize / 2}
          color={palette.text}
          anchor="start"
        />
      </g>
    );
  }

  const textTop = PADDING + ICON_SIZE + 4;
  const textHeight = height - textTop - 4;
  const fits = Math.max(1, Math.floor(textHeight / LINE_HEIGHT));
  const text = wrapText(label, width - 2 * PADDING, fits, measure);
  return (
    <g>
      {text.truncated && <title>{label}</title>}
      <rect
        x={0.75}
        y={0.75}
        width={width - 1.5}
        height={height - 1.5}
        rx={8}
        fill={palette.surface}
        stroke={palette.outline}
        strokeWidth={1.5}
      />
      <Icon
        x={(width - ICON_SIZE) / 2}
        y={PADDING}
        width={ICON_SIZE}
        height={ICON_SIZE}
        color={palette.icons[type]}
      />
      <TextLines
        lines={text.lines}
        x={width / 2}
        y={textTop + textHeight / 2}
        color={palette.text}
      />
    </g>
  );
}
