import { createElement, type ReactElement } from 'react';
import { GRID, type IconNode } from '../../domain/model/diagram';
import type { IconName } from '../../domain/model/iconNames';
import type { Size } from '../../domain/model/nodeTypes';
import { isLogo, SYMBOL_SET } from './iconSet';
import { LOGO_ART, type LogoElement } from './logoArt';
import { LOGO_SET } from './logoSet';
import type { Palette } from './palette';
import { TextLines } from './TextLines';
import { LINE_HEIGHT, type MeasureText, type WrappedText, wrapText } from './text';

/** Symbols are drawn on a 24 x 24 grid and scaled. */
const SYMBOL_UNITS = 24;
const MAX_LINES = 3;
const MAX_TEXT_WIDTH = 120;
/** Text takes a second and third line only when the picture stays this large. */
const MIN_PICTURE = 40;

interface IconPictureProps {
  readonly name: IconName;
  readonly size: number;
  readonly x?: number;
  readonly y?: number;
  /** Of symbols; logos have their own colours. */
  readonly color: string;
  /** Drawn behind dark logos. */
  readonly logoTile: string;
}

const drawElement = ([tag, props, ...children]: LogoElement, index: number): ReactElement =>
  createElement(tag, { ...props, key: index }, ...children.map(drawElement));

export function IconPicture(props: IconPictureProps): ReactElement {
  const { name, size, x = 0, y = 0, color, logoTile } = props;
  if (!isLogo(name)) {
    const { icon: Picture } = SYMBOL_SET[name];
    return (
      <Picture
        x={x}
        y={y}
        width={size}
        height={size}
        // Lines stay about 2 px thick however large the icon is.
        strokeWidth={Math.min(2, (2 * SYMBOL_UNITS) / size)}
        color={color}
        aria-hidden="true"
      />
    );
  }
  const { viewBox, elements } = LOGO_ART[name];
  const margin = LOGO_SET[name].isDark ? size * 0.1 : 0;
  return (
    <svg x={x} y={y} width={size} height={size} aria-hidden="true">
      {margin > 0 && <rect width={size} height={size} rx={size * 0.15} fill={logoTile} />}
      <svg
        x={margin}
        y={margin}
        width={size - 2 * margin}
        height={size - 2 * margin}
        viewBox={viewBox}
        aria-hidden="true"
      >
        {elements.map(drawElement)}
      </svg>
    </svg>
  );
}

interface Layout {
  readonly text: WrappedText;
  readonly textHeight: number;
  /** Width and height of the picture. */
  readonly side: number;
}

/** The text is at the bottom, and the picture fills the rest. */
function layOut({ label, width, height }: IconNode, measure: MeasureText): Layout {
  const lines = Math.floor((height - MIN_PICTURE) / LINE_HEIGHT);
  const text = wrapText(label, width, Math.min(MAX_LINES, Math.max(1, lines)), measure);
  const textHeight = text.lines.length * LINE_HEIGHT;
  return { text, textHeight, side: Math.min(width, height - textHeight) };
}

/** Room for a picture as large as `before` has, with the text of `node` below it. */
export function fitIcon({ label }: IconNode, before: IconNode, measure: MeasureText): Size {
  const { side } = layOut(before, measure);
  const widths = wrapText(label, Math.max(side, MAX_TEXT_WIDTH), MAX_LINES, measure).lines.map(
    (line) => measure(line),
  );
  // Both sides grow by whole grid steps, so the picture stays in place on the grid.
  const extra = Math.max(0, ...widths.map((width) => width - side));
  const width = side + Math.ceil(extra / (2 * GRID)) * 2 * GRID;
  const { lines } = wrapText(label, width, MAX_LINES, measure);
  return { width, height: side + lines.length * LINE_HEIGHT };
}

interface IconShapeProps {
  readonly node: IconNode;
  readonly palette: Palette;
  readonly measure: MeasureText;
}

export function IconShape({ node, palette, measure }: IconShapeProps): ReactElement {
  const { icon, label, width, height } = node;
  const { text, textHeight, side } = layOut(node, measure);
  return (
    <g>
      {text.truncated && <title>{label}</title>}
      <IconPicture
        name={icon}
        size={side}
        x={(width - side) / 2}
        y={(height - textHeight - side) / 2}
        color={palette.icons.icon}
        logoTile={palette.logoTile}
      />
      {label !== '' && (
        <TextLines
          lines={text.lines}
          x={width / 2}
          y={height - textHeight / 2}
          color={palette.text}
        />
      )}
    </g>
  );
}
