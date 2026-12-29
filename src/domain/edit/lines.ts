import {
  type DiagramContent,
  type Line,
  type LineEnd,
  type LineId,
  type NodeId,
  type Point,
  snap,
} from '../model/diagram';
import type { Size } from '../model/nodeTypes';
import { assignLines } from './boundaries';
import { endPoint, freeAt, loosen, type Rects, rectsOf } from './lineEnds';

// Like every edit, these return the same object when they change nothing.

export const NEW_LINE_SIZE: Size = { width: 160, height: 0 };

/** Adds a level line with its middle at `at`. */
export function addLine(
  content: DiagramContent,
  { id, at }: { readonly id: LineId; readonly at: Point },
): DiagramContent {
  const start = { x: snap(at.x - NEW_LINE_SIZE.width / 2), y: snap(at.y) };
  const line: Line = {
    id,
    start: freeAt(start),
    end: freeAt({ x: start.x + NEW_LINE_SIZE.width, y: start.y }),
    label: '',
    line: 'solid',
    heads: 'none',
    boundaryId: null,
  };
  const lines = assignLines([...content.lines, line], content.nodes, (added) => added === line);
  return { ...content, lines };
}

const isSameEnd = (a: LineEnd, b: LineEnd): boolean =>
  a.kind === 'free'
    ? b.kind === 'free' && a.x === b.x && a.y === b.y
    : b.kind === 'stuck' && a.nodeId === b.nodeId && a.across === b.across && a.down === b.down;

/** Moves one end. A line without length could no longer be seen or grabbed, so it is refused. */
export function moveLineEnd(
  content: DiagramContent,
  id: LineId,
  which: 'start' | 'end',
  to: LineEnd,
): DiagramContent {
  const current = content.lines.find((line) => line.id === id);
  if (!current || isSameEnd(current[which], to)) return content;
  if (to.kind === 'stuck') {
    const node = content.nodes.find((candidate) => candidate.id === to.nodeId);
    if (!node || node.type === 'text') return content;
  }
  const next = { ...current, [which]: to };
  const rects = rectsOf(content.nodes);
  const [start, end] = [endPoint(next.start, rects), endPoint(next.end, rects)];
  if (Math.hypot(end.x - start.x, end.y - start.y) < 1) return content;
  const lines = content.lines.map((line) => (line === current ? next : line));
  return { ...content, lines: assignLines(lines, content.nodes, (line) => line === next) };
}

export function styleLine(
  content: DiagramContent,
  id: LineId,
  style: Partial<Pick<Line, 'line' | 'heads'>>,
): DiagramContent {
  const current = content.lines.find((line) => line.id === id);
  if (!current) return content;
  const next: Line = { ...current, ...style };
  if (next.line === current.line && next.heads === current.heads) return content;
  return { ...content, lines: content.lines.map((line) => (line === current ? next : line)) };
}

/**
 * A line after a move. Ends on moving shapes follow by themselves. A line that is moved itself comes
 * loose from shapes that stay; one that a boundary carries does not.
 */
export function moveLine(
  line: Line,
  rects: Rects,
  delta: Point,
  { isSelected, isMoving }: { isSelected: boolean; isMoving: (id: NodeId) => boolean },
): Line {
  const loose = isSelected ? loosen(line, rects, (id) => !isMoving(id)) : line;
  const shift = (end: LineEnd): LineEnd =>
    end.kind === 'free' ? freeAt({ x: end.x + delta.x, y: end.y + delta.y }) : end;
  return { ...loose, start: shift(loose.start), end: shift(loose.end) };
}
