import { expect, test } from 'vitest';
import { NODE_TYPES } from './nodeTypes';
import { TOOLS, toolLabel } from './tools';

test('the palette holds the line and every node type once, with one tool for plain shapes', () => {
  expect([...TOOLS, 'round', 'cloud'].sort()).toEqual([...NODE_TYPES, 'line'].sort());
  expect(toolLabel('box')).toBe('Shape');
});
