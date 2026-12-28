import type { ReactElement } from 'react';
import type { Arrow, Point, Rect } from '../../domain/model/diagram';
import type { Palette } from './palette';
import type { Route } from './routeArrows';
import { TextLines } from './TextLines';
import { LINE_HEIGHT, type MeasureText, type WrappedText, wrapText } from './text';

const HEAD_LENGTH = 10;
const HEAD_HALF_WIDTH = 5;
const LABEL_MAX_WIDTH = 160;
const LABEL_MAX_LINES = 2;

/** Unit vector from `from` to `to`; route segments are never diagonal. */
const direction = (from: Point, to: Point): Point => ({
  x: Math.sign(to.x - from.x),
  y: Math.sign(to.y - from.y),
});

const along = (point: Point, unit: Point, distance: number): Point => ({
  x: point.x + unit.x * distance,
  y: point.y + unit.y * distance,
});

function headPath(tip: Point, before: Point): string {
  const unit = direction(before, tip);
  const base = along(tip, unit, -HEAD_LENGTH);
  const side = { x: -unit.y, y: unit.x };
  const left = along(base, side, HEAD_HALF_WIDTH);
  const right = along(base, side, -HEAD_HALF_WIDTH);
  return `M${tip.x} ${tip.y}L${left.x} ${left.y}L${right.x} ${right.y}Z`;
}

export const linePath = (points: readonly Point[]): string =>
  points.map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x} ${point.y}`).join('');

const wrapLabel = (label: string, measure: MeasureText): WrappedText =>
  wrapText(label, LABEL_MAX_WIDTH, LABEL_MAX_LINES, measure);

function labelRect(lines: readonly string[], at: Point, measure: MeasureText): Rect {
  const width = Math.max(0, ...lines.map((line) => measure(line))) + 8;
  const height = lines.length * LINE_HEIGHT + 2;
  return { x: at.x - width / 2, y: at.y - height / 2, width, height };
}

/** Area covered by an arrow's label, or null when it has none. */
export function arrowLabelRect(label: string, at: Point, measure: MeasureText): Rect | null {
  return label ? labelRect(wrapLabel(label, measure).lines, at, measure) : null;
}

type ArrowShapeProps = Pick<Arrow, 'label' | 'line' | 'direction'> & {
  readonly route: Route;
  readonly palette: Palette;
  readonly measure: MeasureText;
  readonly color?: string;
};

export function ArrowShape(props: ArrowShapeProps): ReactElement | null {
  const { label, line, route, palette, measure, color = palette.arrow } = props;
  const { points, labelAt } = route;
  const [start, second] = points;
  const beforeEnd = points.at(-2);
  const end = points.at(-1);
  if (!start || !second || !beforeEnd || !end) return null;

  const text = wrapLabel(label, measure);
  const rect = arrowLabelRect(label, labelAt, measure);
  return (
    <g>
      <path
        d={linePath(points)}
        fill="none"
        stroke={color}
        strokeWidth={1.5}
        strokeDasharray={line === 'dashed' ? '6 4' : undefined}
      />
      <path d={headPath(end, beforeEnd)} fill={color} />
      {props.direction === 'twoWay' && <path d={headPath(start, second)} fill={color} />}
      {rect && (
        <g>
          {text.truncated && <title>{label}</title>}
          <rect {...rect} rx={3} fill={palette.canvas} />
          <TextLines lines={text.lines} x={labelAt.x} y={labelAt.y} color={palette.text} />
        </g>
      )}
    </g>
  );
}
