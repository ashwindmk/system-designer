import { describe, expect, test } from 'vitest';
import { NODE_TYPES } from './nodeTypes';
import { searchTools, TOOLS, toolLabel } from './tools';

test('the palette holds the line and every node type once, with one tool for plain shapes', () => {
  expect([...TOOLS, 'round', 'cloud'].sort()).toEqual([...NODE_TYPES, 'line'].sort());
  expect(toolLabel('box')).toBe('Shape');
});

describe('tool search', () => {
  const found = (query: string) => searchTools(query).flatMap(({ tools }) => tools);

  test.each([
    ['db', ['database', 'distributedDatabase']],
    ['REDIS', ['cache', 'distributedCache']],
    ['kafka', ['queue']],
    ['gateway', ['apiGateway']],
    ['job', ['worker']],
    ['elastic', ['searchIndex']],
    ['s3', ['objectStorage']],
    ['lb', ['loadBalancer']],
    ['json', ['format']],
    ['  dist   cache ', ['distributedCache']],
    ['qwerty', []],
  ])('"%s" finds %j', (query, tools) => {
    expect(found(query)).toEqual(tools);
  });

  test.each(TOOLS)('the name of %s finds it first', (tool) => {
    expect(found(toolLabel(tool))[0]).toBe(tool);
  });

  test('lists everything without a query, and leaves out empty sections', () => {
    expect(found(' ')).toEqual(TOOLS);
    expect(searchTools('proxy').map(({ label }) => label)).toEqual(['Components']);
  });
});
