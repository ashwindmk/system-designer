import { expect, test } from 'vitest';
import { NODE_TYPES } from './nodeTypes';
import { TOOLS } from './tools';

test('the palette holds every node type and the line exactly once', () => {
  expect([...TOOLS].sort()).toEqual([...NODE_TYPES, 'line'].sort());
});
