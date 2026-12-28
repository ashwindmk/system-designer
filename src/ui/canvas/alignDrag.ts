import { type Point, type Rect, snap } from '../../domain/model/diagram';

/** A line through nodes that share an edge or centre. */
export interface Guide {
  /** 'x' is a vertical line at that x, 'y' a horizontal one. */
  readonly axis: 'x' | 'y';
  readonly at: number;
  readonly from: number;
  readonly to: number;
}

interface AlignOptions {
  /** How close two lines must be to snap together. */
  readonly tolerance: number;
  /** Ignore guides and grid. */
  readonly free: boolean;
}

export interface Alignment {
  /** How far to shift the dragged nodes. */
  readonly delta: Point;
  readonly guides: readonly Guide[];
}

interface Span {
  readonly start: number;
  readonly end: number;
}

interface Match {
  readonly shift: number;
  readonly at: number;
  readonly other: Rect;
  readonly gap: number;
}

const spanOf = (rect: Rect, axis: 'x' | 'y'): Span =>
  axis === 'x'
    ? { start: rect.x, end: rect.x + rect.width }
    : { start: rect.y, end: rect.y + rect.height };

const across = (axis: 'x' | 'y'): 'x' | 'y' => (axis === 'x' ? 'y' : 'x');

/** The centre comes first, so equally sized nodes get one guide through their middle. */
const linesOf = ({ start, end }: Span): readonly number[] => [(start + end) / 2, start, end];

const gapBetween = (a: Span, b: Span): number => Math.max(0, a.start - b.end, b.start - a.end);

/** The closest matching line; among equally close ones, that of the nearest node. */
function findMatch(
  axis: 'x' | 'y',
  moving: Rect,
  others: readonly Rect[],
  tolerance: number,
): Match | null {
  const lines = linesOf(spanOf(moving, axis));
  let best: Match | null = null;
  for (const other of others) {
    const gap = gapBetween(spanOf(moving, across(axis)), spanOf(other, across(axis)));
    linesOf(spanOf(other, axis)).forEach((at, index) => {
      const shift = at - (lines[index] ?? at);
      const distance = Math.abs(shift);
      if (distance > tolerance) return;
      const isBetter =
        !best ||
        distance < Math.abs(best.shift) ||
        (distance === Math.abs(best.shift) && gap < best.gap);
      if (isBetter) best = { shift, at, other, gap };
    });
  }
  return best;
}

/** Snaps the box around the dragged nodes to lines of other nodes, or else to the grid. */
export function alignDrag(
  moving: Rect,
  others: readonly Rect[],
  { tolerance, free }: AlignOptions,
): Alignment {
  if (free) {
    const delta = { x: Math.round(moving.x) - moving.x, y: Math.round(moving.y) - moving.y };
    return { delta, guides: [] };
  }
  const matches = {
    x: findMatch('x', moving, others, tolerance),
    y: findMatch('y', moving, others, tolerance),
  };
  const delta = {
    x: matches.x?.shift ?? snap(moving.x) - moving.x,
    y: matches.y?.shift ?? snap(moving.y) - moving.y,
  };
  const placed = { ...moving, x: moving.x + delta.x, y: moving.y + delta.y };
  const guides = (['x', 'y'] as const).flatMap((axis) => {
    const match = matches[axis];
    if (!match) return [];
    const [a, b] = [spanOf(placed, across(axis)), spanOf(match.other, across(axis))];
    const from = Math.min(a.start, b.start);
    return [{ axis, at: match.at, from, to: Math.max(a.end, b.end) }];
  });
  return { delta, guides };
}
