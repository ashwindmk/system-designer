import { describe, expect, test } from 'vitest';
import { addNode } from '../../domain/edit/nodes';
import { type DiagramContent, EMPTY_CONTENT } from '../../domain/model/diagram';
import { stickTo } from './stickTo';

// 'under' and 'over' both cover -80..80 by -40..40; 'vpc' covers -200..200 by -150..150.
const { nodes } = [
  { id: 'under', type: 'service', at: { x: 0, y: 0 } } as const,
  { id: 'over', type: 'cache', at: { x: 0, y: 0 } } as const,
  { id: 'vpc', type: 'boundary', at: { x: 0, y: 0 } } as const,
  { id: 'oval', type: 'round', at: { x: 1000, y: 0 } } as const,
  { id: 'note', type: 'text', at: { x: 0, y: 500 } } as const,
].reduce<DiagramContent>(addNode, EMPTY_CONTENT);
const stick = (x: number, y: number) => stickTo({ x, y }, nodes, 10);

describe('stickTo', () => {
  test('takes the shape on top, exactly where it was dropped', () => {
    expect(stick(40, 0)).toMatchObject({
      at: { x: 40, y: 0 },
      end: { kind: 'stuck', nodeId: 'over', across: 0.75, down: 0.5 },
    });
  });

  test('moves onto a nearby outline from inside and outside', () => {
    expect(stick(75, 20)?.at).toEqual({ x: 80, y: 20 });
    expect(stick(88, 20)?.at).toEqual({ x: 80, y: 20 });
    expect(stick(91, 20)).toBeNull();
  });

  test('takes a boundary only near its border', () => {
    expect(stick(150, 100)).toBeNull();
    expect(stick(195, 100)).toMatchObject({ at: { x: 200, y: 100 }, node: { id: 'vpc' } });
  });

  test('uses the visible outline of a round shape', () => {
    expect(stick(922, -38)).toBeNull();
    expect(stick(1000, -45)?.at.y).toBeCloseTo(-40, 5);
  });

  test('never takes text', () => {
    expect(stick(0, 500)).toBeNull();
  });
});
