import type { DiagramNode, Line, LineEnd, NodeId, Point, Rect } from '../model/diagram';

export type Rects = ReadonlyMap<NodeId, Rect>;

export const rectsOf = (nodes: readonly DiagramNode[]): Rects =>
  new Map(nodes.map((node) => [node.id, node]));

/** Where an end is. Every stuck end names an existing shape, so the fallback is never seen. */
export function endPoint(end: LineEnd, rects: Rects): Point {
  if (end.kind === 'free') return { x: end.x, y: end.y };
  const { x, y, width, height } = rects.get(end.nodeId) ?? { x: 0, y: 0, width: 0, height: 0 };
  return { x: x + end.across * width, y: y + end.down * height };
}

const clampShare = (value: number): number => Math.min(1, Math.max(0, value));

/** An end that keeps its place on the shape when that is moved or resized. */
export const stuckAt = (nodeId: NodeId, rect: Rect, at: Point): LineEnd => ({
  kind: 'stuck',
  nodeId,
  across: clampShare((at.x - rect.x) / rect.width),
  down: clampShare((at.y - rect.y) / rect.height),
});

export const freeAt = ({ x, y }: Point): LineEnd => ({ kind: 'free', x, y });

/** The box around both ends. */
export function boxAround(a: Point, b: Point): Rect {
  const [x, y] = [Math.min(a.x, b.x), Math.min(a.y, b.y)];
  return { x, y, width: Math.max(a.x, b.x) - x, height: Math.max(a.y, b.y) - y };
}

export const lineBox = ({ start, end }: Line, rects: Rects): Rect =>
  boxAround(endPoint(start, rects), endPoint(end, rects));

/** Lets go of the shapes for which `isGone` is true, leaving the ends where they are. */
export function loosen(line: Line, rects: Rects, isGone: (id: NodeId) => boolean): Line {
  const release = (end: LineEnd): LineEnd =>
    end.kind === 'stuck' && isGone(end.nodeId) ? freeAt(endPoint(end, rects)) : end;
  const [start, end] = [release(line.start), release(line.end)];
  return start === line.start && end === line.end ? line : { ...line, start, end };
}
