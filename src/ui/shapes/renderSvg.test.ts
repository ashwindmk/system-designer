import { describe, expect, test } from 'vitest';
import { connect } from '../../domain/edit/arrows';
import { addLine } from '../../domain/edit/lines';
import { addNode, setLabel } from '../../domain/edit/nodes';
import { type DiagramContent, EMPTY_CONTENT } from '../../domain/model/diagram';
import { DARK_PALETTE } from './palette';
import { renderSvg } from './renderSvg';

const measure = (text: string): number => text.length * 7;

const nodes = [
  { id: 'far', type: 'database', at: { x: -5000, y: 0 } } as const,
  { id: 'near', type: 'service', at: { x: 0, y: 0 } } as const,
  { id: 'vpc', type: 'boundary', at: { x: 0, y: 0 } } as const,
].reduce<DiagramContent>(addNode, EMPTY_CONTENT);
const content = connect(nodes, { id: 'arrow', source: 'far', target: 'near' });

describe('renderSvg', () => {
  test('covers every node plus a margin, wherever it is', () => {
    // From the database's left edge (-5080) to the boundary's right edge (200), 300 high.
    const { markup, width, height } = renderSvg(content, measure);
    expect({ width, height }).toEqual({ width: 5320, height: 340 });
    expect(markup).toContain('viewBox="-5100 -170 5320 340"');
    expect(markup).toContain('Database');
  });

  test('grows for an arrow label that sticks out', () => {
    const near = [
      { id: 'a', type: 'text', at: { x: 0, y: 0 } } as const,
      { id: 'b', type: 'service', at: { x: 0, y: 0 } } as const,
      { id: 'c', type: 'service', at: { x: 0, y: 300 } } as const,
    ].reduce<DiagramContent>(addNode, EMPTY_CONTENT);
    const joined = connect(near, { id: 'arrow', source: 'b', target: 'c' });
    const labelled = setLabel(joined, 'arrow', 'a label of 22 letters!');
    expect(renderSvg(labelled, measure).width).toBeGreaterThan(renderSvg(joined, measure).width);
  });

  test('draws boundaries first, then arrows, then other nodes', () => {
    const { markup } = renderSvg(setLabel(content, 'arrow', 'SQL'), measure);
    const order = ['Boundary', 'SQL', 'Service'].map((label) => markup.indexOf(label));
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  test('contains lines, also when there is nothing else, and draws them last', () => {
    const alone = addLine(EMPTY_CONTENT, { id: 'line', at: { x: 0, y: 0 } });
    expect(renderSvg(alone, measure)).toMatchObject({ width: 200, height: 40 });
    const over = setLabel(addLine(content, { id: 'line', at: { x: 0, y: 0 } }), 'line', 'Sync');
    const { markup } = renderSvg(over, measure);
    expect(markup.indexOf('Sync')).toBeGreaterThan(markup.indexOf('Service'));
  });

  test('escapes labels and drops characters that XML forbids', () => {
    const { markup } = renderSvg(setLabel(content, 'near', '<b>&\u0001x'), measure);
    expect(markup).toContain('&lt;b&gt;&amp;x');
    expect(markup).not.toContain('<b>');
  });

  test('uses only light colours', () => {
    const { markup } = renderSvg(content, measure);
    expect(markup).toContain('fill="#ffffff"');
    expect(markup).not.toContain(DARK_PALETTE.surface);
  });
});
