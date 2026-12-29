import { describe, expect, test } from 'vitest';
import {
  type DiagramContent,
  EMPTY_CONTENT,
  type Line,
  type LineEnd,
  type Point,
} from '../model/diagram';
import { setAttached } from './boundaries';
import { copy, paste } from './clipboard';
import { endPoint, rectsOf } from './lineEnds';
import { addLine, moveLineEnd, styleLine } from './lines';
import { addNode, moveNodes, remove, resizeNode, setLabel } from './nodes';

const ids = (...values: string[]): ReadonlySet<string> => new Set(values);
const stuck = (nodeId: string, across = 0, down = 0.5): LineEnd => ({
  kind: 'stuck',
  nodeId,
  across,
  down,
});
const free = (x: number, y: number): LineEnd => ({ kind: 'free', x, y });

const lineOf = (content: DiagramContent, id = 'line'): Line => {
  const line = content.lines.find((candidate) => candidate.id === id);
  if (!line) throw new Error(`No line ${id}`);
  return line;
};

const points = (content: DiagramContent, id = 'line'): readonly [Point, Point] => {
  const { start, end } = lineOf(content, id);
  const rects = rectsOf(content.nodes);
  return [endPoint(start, rects), endPoint(end, rects)];
};

// 'a' covers -80..80 by -40..40, 'b' the same around 600,0, and 'vpc' 400..800 by -150..150.
const shapes = [
  { id: 'a', type: 'service', at: { x: 0, y: 0 } } as const,
  { id: 'b', type: 'service', at: { x: 600, y: 0 } } as const,
  { id: 'note', type: 'text', at: { x: 0, y: 500 } } as const,
  { id: 'vpc', type: 'boundary', at: { x: 600, y: 0 } } as const,
].reduce<DiagramContent>(addNode, EMPTY_CONTENT);
const loose = addLine(shapes, { id: 'line', at: { x: 203, y: 298 } });
const halfStuck = moveLineEnd(loose, 'line', 'start', stuck('a', 1));
const fullyStuck = moveLineEnd(halfStuck, 'line', 'end', stuck('b'));

describe('lines', () => {
  test('start level, solid, without heads or text, on the grid', () => {
    expect(lineOf(loose)).toEqual({
      id: 'line',
      start: free(120, 300),
      end: free(280, 300),
      label: '',
      line: 'solid',
      heads: 'none',
      boundaryId: null,
    });
  });

  test('can be labelled and styled, or stay the same object', () => {
    expect(lineOf(setLabel(loose, 'line', ' Sync ')).label).toBe('Sync');
    expect(lineOf(styleLine(loose, 'line', { heads: 'both' })).heads).toBe('both');
    expect(styleLine(loose, 'line', { line: 'solid' })).toBe(loose);
    expect(styleLine(loose, 'a', { line: 'dashed' })).toBe(loose);
  });

  test('ends stick to a place on a shape and follow it', () => {
    expect(points(fullyStuck)).toEqual([
      { x: 80, y: 0 },
      { x: 520, y: 0 },
    ]);
    const moved = moveNodes(fullyStuck, ids('a'), { x: 10, y: 20 });
    expect(points(moved)[0]).toEqual({ x: 90, y: 20 });
    const resized = resizeNode(fullyStuck, 'a', { x: -80, y: -40, width: 300, height: 200 });
    expect(points(resized)[0]).toEqual({ x: 220, y: 60 });
  });

  test.each<[string, string, LineEnd]>([
    ['the same place', 'line', stuck('a', 1)],
    ['text', 'line', stuck('note')],
    ['a missing shape', 'line', stuck('missing')],
    ['the other end', 'line', free(280, 300)],
    ['another object', 'a', free(0, 0)],
  ])('an end cannot be moved to %s', (_case, id, end) => {
    expect(moveLineEnd(halfStuck, id, 'start', end)).toBe(halfStuck);
  });

  describe('when moved', () => {
    const by = { x: 30, y: 40 };

    test('alone, move whole and come loose', () => {
      const after = moveNodes(fullyStuck, ids('line'), by);
      expect(lineOf(after)).toMatchObject({ start: free(110, 40), end: free(550, 40) });
      expect(after.nodes).toEqual(fullyStuck.nodes);
    });

    test('with one of their shapes, stay stuck to that one only', () => {
      const after = moveNodes(fullyStuck, ids('line', 'a'), by);
      expect(lineOf(after)).toMatchObject({ start: stuck('a', 1), end: free(550, 40) });
    });

    test('by moving a shape, keep their free end', () => {
      const after = moveNodes(halfStuck, ids('a'), by);
      expect(lineOf(after)).toBe(lineOf(halfStuck));
    });

    test('nothing happens for an unknown ID', () => {
      expect(moveNodes(loose, ids('missing'), by)).toBe(loose);
    });
  });

  test('stay where they are when a shape at their end is removed', () => {
    const after = remove(fullyStuck, ids('a'));
    expect(lineOf(after)).toMatchObject({ start: free(80, 0), end: stuck('b') });
    expect(points(after)).toEqual(points(fullyStuck));
    expect(remove(fullyStuck, ids('line')).lines).toEqual([]);
  });

  describe('and boundaries', () => {
    const inside = moveLineEnd(
      moveLineEnd(loose, 'line', 'start', free(450, 100)),
      'line',
      'end',
      free(700, 120),
    );
    const attached = setAttached(inside, 'vpc', true);

    test('belong to an attached one only when both ends are inside', () => {
      expect(lineOf(inside).boundaryId).toBeNull();
      expect(lineOf(attached).boundaryId).toBe('vpc');
      const out = moveLineEnd(attached, 'line', 'start', free(390, 100));
      expect(lineOf(out).boundaryId).toBeNull();
      expect(lineOf(moveLineEnd(out, 'line', 'start', free(410, 100))).boundaryId).toBe('vpc');
      const added = addLine(attached, { id: 'new', at: { x: 600, y: 0 } });
      expect(lineOf(added, 'new').boundaryId).toBe('vpc');
    });

    test('move along once, and are not captured by one passing over', () => {
      for (const selected of [ids('vpc'), ids('vpc', 'line')]) {
        const after = moveNodes(attached, selected, { x: 10, y: 0 });
        expect(points(after)[0]).toEqual({ x: 460, y: 100 });
        expect(lineOf(after).boundaryId).toBe('vpc');
      }
      const other = addLine(attached, { id: 'new', at: { x: 1100, y: 0 } });
      const passed = moveNodes(other, ids('vpc'), { x: 500, y: 0 });
      expect(lineOf(passed, 'new').boundaryId).toBeNull();
    });

    test('are released when dragged out, detached, removed or resized away', () => {
      const away = moveNodes(attached, ids('line'), { x: 0, y: 500 });
      const small = { x: 400, y: -150, width: 120, height: 80 };
      for (const content of [
        away,
        setAttached(attached, 'vpc', false),
        remove(attached, ids('vpc')),
        resizeNode(attached, 'vpc', small),
      ]) {
        expect(lineOf(content).boundaryId).toBeNull();
      }
    });
  });

  describe('when copied', () => {
    const counter = (): (() => string) => {
      let next = 0;
      return () => `new${next++}`;
    };
    const pasteCopy = (content: DiagramContent, ...chosen: string[]) =>
      paste(content, copy(content, ids(...chosen)), { x: 20, y: 20 }, counter());

    test('alone, come loose from shapes that are not', () => {
      const { content, pasted } = pasteCopy(fullyStuck, 'line');
      const [id = ''] = pasted;
      expect(lineOf(content, id)).toMatchObject({ start: free(100, 20), end: free(540, 20) });
      expect(content.nodes).toHaveLength(4);
    });

    test('between copied shapes, join the copies', () => {
      const { content } = pasteCopy(fullyStuck, 'a', 'b');
      expect(content.lines).toHaveLength(2);
      expect(content.lines[1]).toMatchObject({ start: stuck('new0', 1), end: stuck('new1') });
    });

    test('with their boundary, belong to its copy', () => {
      const line = addLine(shapes, { id: 'line', at: { x: 600, y: 100 } });
      const { content } = pasteCopy(setAttached(line, 'vpc', true), 'vpc');
      const boundary = content.nodes.findLast(({ type }) => type === 'boundary');
      expect(content.lines[1]?.boundaryId).toBe(boundary?.id);
    });
  });
});
