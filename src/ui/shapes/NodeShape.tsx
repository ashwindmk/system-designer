import type { ReactElement } from 'react';
import type { DiagramNode, Outline } from '../../domain/model/diagram';
import { LANGUAGE_LABELS } from '../../domain/model/languages';
import { CodeLines } from './CodeShape';
import { HEADER_HEIGHT, PADDING, TITLE_GAP } from './contentBlock';
import { IconShape } from './IconShape';
import { cloudPath, LABEL_SHARE } from './outline';
import { PictureShape } from './PictureShape';
import type { Palette } from './palette';
import { RequirementItems } from './RequirementsShape';
import { TableRows } from './TableShape';
import { TextLines } from './TextLines';
import { cutText, LINE_HEIGHT, type MeasureText, wrapText } from './text';
import { TOOL_ICONS } from './toolIcons';

const ICON_SIZE = 22;
/** Kept free at the right of a boundary's title for the canvas's attach button. */
const ATTACH_BUTTON_SPACE = 40;

interface NodeShapeProps {
  readonly node: DiagramNode;
  readonly palette: Palette;
  readonly measure: MeasureText;
}

/** Share of a Round or Cloud boundary: how far down its title is, and how wide it may be. */
const TITLE_SHARE = { down: 0.14, width: 0.6 };

interface FrameProps {
  readonly outline: Outline;
  readonly width: number;
  readonly height: number;
  readonly radius: number;
  readonly fill: string;
  readonly stroke: string;
  readonly strokeDasharray?: string;
}

/** The outline of a shape, drawn just inside its rectangle. */
export function Frame({ outline, width, height, radius, ...paint }: FrameProps): ReactElement {
  const style = { ...paint, strokeWidth: 1.5 };
  if (outline === 'round') {
    const [cx, cy] = [width / 2, height / 2];
    return <ellipse cx={cx} cy={cy} rx={cx - 0.75} ry={cy - 0.75} {...style} />;
  }
  if (outline === 'cloud') {
    const inner = { width: width - 1.5, height: height - 1.5 };
    return <path d={cloudPath(inner)} transform="translate(0.75 0.75)" {...style} />;
  }
  return (
    <rect x={0.75} y={0.75} width={width - 1.5} height={height - 1.5} rx={radius} {...style} />
  );
}

/** Draws a node with its top-left corner at the origin. */
export function NodeShape({ node, palette, measure }: NodeShapeProps): ReactElement {
  const { type, label, width, height } = node;
  const Icon = TOOL_ICONS[type];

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
  if (type === 'image' || type === 'mermaid')
    return <PictureShape node={node} palette={palette} measure={measure} />;

  if (type === 'requirements' || type === 'table' || type === 'format' || type === 'code') {
    const language = 'language' in node ? LANGUAGE_LABELS[node.language] : '';
    const languageRoom = language === '' ? 0 : measure(language) + TITLE_GAP;
    const title = cutText(label, width - 2 * PADDING - languageRoom, measure, 'bold');
    return (
      <g>
        {title !== label && <title>{label}</title>}
        <Frame
          outline="box"
          width={width}
          height={height}
          radius={8}
          fill={palette.surface}
          stroke={palette.outline}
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
        {type === 'table' && <TableRows node={node} palette={palette} measure={measure} />}
        {type === 'requirements' && (
          <RequirementItems node={node} palette={palette} measure={measure} />
        )}
        {'language' in node && <CodeLines node={node} palette={palette} measure={measure} />}
      </g>
    );
  }

  if (type === 'boundary') {
    const iconSize = 16;
    const iconRoom = iconSize + 6;
    const isBox = node.outline === 'box';
    const room = isBox
      ? width - PADDING - iconRoom - ATTACH_BUTTON_SPACE
      : width * TITLE_SHARE.width - iconRoom;
    const text = wrapText(label, room, 1, measure);
    const titleWidth = iconRoom + measure(text.lines[0] ?? '');
    const left = isBox ? PADDING : (width - titleWidth) / 2;
    const middle = isBox
      ? PADDING + iconSize / 2
      : Math.max(PADDING + iconSize / 2, height * TITLE_SHARE.down);
    return (
      <g>
        {text.truncated && <title>{label}</title>}
        <Frame
          outline={node.outline}
          width={width}
          height={height}
          radius={10}
          fill={palette.boundaryFill}
          stroke={palette.boundaryOutline}
          strokeDasharray="6 4"
        />
        <Icon
          x={left}
          y={middle - iconSize / 2}
          width={iconSize}
          height={iconSize}
          color={palette.icons[type]}
        />
        <TextLines
          lines={text.lines}
          x={left + iconRoom}
          y={middle}
          color={palette.text}
          anchor="start"
        />
      </g>
    );
  }

  if (type === 'box' || type === 'round' || type === 'cloud') {
    const share = LABEL_SHARE[type];
    const room = { width: width * share.width - PADDING, height: height * share.height - 4 };
    const fits = Math.max(1, Math.floor(room.height / LINE_HEIGHT));
    const text = wrapText(label, room.width, fits, measure);
    return (
      <g>
        {text.truncated && <title>{label}</title>}
        <Frame
          outline={type}
          width={width}
          height={height}
          radius={8}
          fill={palette.surface}
          stroke={palette.outline}
        />
        <TextLines lines={text.lines} x={width / 2} y={height / 2} color={palette.text} />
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
      <Frame
        outline="box"
        width={width}
        height={height}
        radius={8}
        fill={palette.surface}
        stroke={palette.outline}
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
