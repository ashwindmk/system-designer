import { describe, expect, test } from 'vitest';
import type { Rect } from '../../domain/model/diagram';
import { alignDrag } from './alignDrag';

const rect = (x: number, y: number, width = 100, height = 60): Rect => ({ x, y, width, height });
const options = { tolerance: 5, free: false };

describe('aligning a drag', () => {
  test.each([
    ['left', rect(304, 500, 180), 303 - 304],
    ['centre', rect(265, 500, 180), 353 - 355],
    ['right', rect(220, 500, 180), 403 - 400],
  ])('snaps to the %s of another node', (_line, moving, shift) => {
    expect(alignDrag(moving, [rect(303, 0)], options).delta.x).toBe(shift);
  });

  test.each([
    ['top', rect(500, 104, 100, 90), 103 - 104],
    ['middle', rect(500, 90, 100, 90), 133 - 135],
    ['bottom', rect(500, 76, 100, 90), 163 - 166],
  ])('snaps to the %s of another node', (_line, moving, shift) => {
    expect(alignDrag(moving, [rect(0, 103)], options).delta.y).toBe(shift);
  });

  test('draws one guide through both nodes', () => {
    const { guides } = alignDrag(rect(301, 200), [rect(303, 0)], options);
    expect(guides).toEqual([{ axis: 'x', at: 353, from: 0, to: 260 }]);
  });

  test('uses the grid, without a guide, where nothing is close enough', () => {
    expect(alignDrag(rect(309, 194), [rect(303, 0)], options)).toEqual({
      delta: { x: 1, y: -4 },
      guides: [],
    });
  });

  test('treats each axis on its own', () => {
    const { delta, guides } = alignDrag(rect(302, 194), [rect(303, 0)], options);
    expect(delta).toEqual({ x: 1, y: -4 });
    expect(guides).toHaveLength(1);
  });

  test('prefers the closest line, then the nearest node', () => {
    const closest = alignDrag(rect(302, 500), [rect(306, 400), rect(301, 0)], options);
    expect(closest.delta.x).toBe(-1);
    const nearest = alignDrag(rect(302, 500), [rect(303, 0), rect(303, 400)], options);
    expect(nearest.guides[0]).toMatchObject({ from: 400, to: 560 });
  });

  test('needs a smaller distance when zoomed in', () => {
    const zoomedIn = alignDrag(rect(306, 500), [rect(303, 0)], { tolerance: 1.25, free: false });
    expect(zoomedIn.guides).toEqual([]);
  });

  test('only rounds to whole pixels when free', () => {
    const { delta, guides } = alignDrag(rect(302.4, 7.5), [rect(303, 0)], {
      ...options,
      free: true,
    });
    expect(delta.x).toBeCloseTo(-0.4);
    expect(delta.y).toBeCloseTo(0.5);
    expect(guides).toEqual([]);
  });
});
