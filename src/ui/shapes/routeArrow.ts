import type { Arrow, Point, Rect } from '../../domain/model/diagram';

export interface Route {
  readonly points: readonly Point[];
  readonly labelAt: Point;
}

const PAIR_OFFSET = 10;

/** Distance from the centre line that keeps A→B and B→A side by side. */
export function pairOffset(arrow: Arrow, arrows: readonly Arrow[]): number {
  const paired = arrows.some(
    (other) => other.source === arrow.target && other.target === arrow.source,
  );
  if (!paired) return 0;
  return arrow.source < arrow.target ? -PAIR_OFFSET : PAIR_OFFSET;
}

/** Right-angled route between the facing sides of two nodes. */
export function routeArrow(source: Rect, target: Rect, offset: number): Route {
  const from = { x: source.x + source.width / 2, y: source.y + source.height / 2 };
  const to = { x: target.x + target.width / 2, y: target.y + target.height / 2 };
  const gapX = Math.abs(to.x - from.x) - (source.width + target.width) / 2;
  const gapY = Math.abs(to.y - from.y) - (source.height + target.height) / 2;
  const signX = to.x >= from.x ? 1 : -1;
  const signY = to.y >= from.y ? 1 : -1;
  // Shifting the elbow against the lanes keeps paired arrows from crossing.
  const elbowShift = -offset * signX * signY;

  if (gapX >= gapY) {
    const start = { x: from.x + (signX * source.width) / 2, y: from.y + offset };
    const end = { x: to.x - (signX * target.width) / 2, y: to.y + offset };
    const middle = (start.x + end.x) / 2;
    if (start.y === end.y) return { points: [start, end], labelAt: { x: middle, y: start.y } };
    const x = middle + elbowShift;
    return {
      points: [start, { x, y: start.y }, { x, y: end.y }, end],
      labelAt: { x, y: (start.y + end.y) / 2 },
    };
  }

  const start = { x: from.x + offset, y: from.y + (signY * source.height) / 2 };
  const end = { x: to.x + offset, y: to.y - (signY * target.height) / 2 };
  const middle = (start.y + end.y) / 2;
  if (start.x === end.x) return { points: [start, end], labelAt: { x: start.x, y: middle } };
  const y = middle + elbowShift;
  return {
    points: [start, { x: start.x, y }, { x: end.x, y }, end],
    labelAt: { x: (start.x + end.x) / 2, y },
  };
}
