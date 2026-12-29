import { describe, expect, test } from 'vitest';
import { connect } from '../../domain/edit/arrows';
import { setAttached } from '../../domain/edit/boundaries';
import { addNode, moveNodes, resizeNode } from '../../domain/edit/nodes';
import { type DiagramContent, EMPTY_CONTENT } from '../../domain/model/diagram';
import { toFlowEdges, toFlowNodes, toMove, withSelection } from './projection';

const NONE: ReadonlySet<string> = new Set();

// 'a' sits inside 'vpc', whose top-left corner is at -200, -150.
const detached = [
  { id: 'a', type: 'service', at: { x: 0, y: 0 } },
  { id: 'vpc', type: 'boundary', at: { x: 0, y: 0 } },
  { id: 'b', type: 'cache', at: { x: 600, y: 0 } },
].reduce<DiagramContent>(
  (current, node) => addNode(current, node as Parameters<typeof addNode>[1]),
  EMPTY_CONTENT,
);
const content = setAttached(detached, 'vpc', true);

describe('projection to React Flow', () => {
  test('puts boundaries first and positions their contents relative to them', () => {
    const nodes = toFlowNodes(content, new Set(['b']), []);
    expect(nodes.map(({ id }) => id)).toEqual(['vpc', 'a', 'b']);
    expect(nodes[1]).toMatchObject({ parentId: 'vpc', position: { x: 120, y: 110 } });
    expect(nodes[2]?.parentId).toBeUndefined();
    expect(nodes.map(({ selected }) => selected)).toEqual([false, false, true]);
  });

  test('leaves the contents of a detached boundary independent', () => {
    const nodes = toFlowNodes(detached, NONE, []);
    expect(nodes[1]).toMatchObject({ id: 'a', position: { x: -80, y: -40 } });
    expect(nodes[1]?.parentId).toBeUndefined();
  });

  test('changing the selection keeps unaffected nodes and live positions', () => {
    const nodes = toFlowNodes(content, NONE, []);
    const next = withSelection(nodes, new Set(['a']));
    expect(next[0]).toBe(nodes[0]);
    expect(next[1]).toMatchObject({ selected: true, position: nodes[1]?.position });
  });

  test('names arrows after the nodes they join', () => {
    const joined = connect(content, { id: 'ab', source: 'a', target: 'b' });
    const edges = toFlowEdges(joined, NONE, toFlowNodes(joined, NONE, []), []);
    expect(edges[0]?.ariaLabel).toBe('Arrow from Service to Cache');
  });

  test('moves only the arrows affected by a drag in progress', () => {
    const more = [
      { id: 'c', type: 'queue', at: { x: 0, y: 900 } } as const,
      { id: 'd', type: 'queue', at: { x: 600, y: 900 } } as const,
    ].reduce<DiagramContent>(addNode, content);
    const joined = [
      { id: 'ab', source: 'a', target: 'b' },
      { id: 'cd', source: 'c', target: 'd' },
    ].reduce(connect, more);
    const nodes = toFlowNodes(joined, NONE, []);
    const before = toFlowEdges(joined, NONE, nodes, []);
    // The boundary moves, and carries 'a' with it.
    const dragged = nodes.map((node) =>
      node.id === 'vpc' ? { ...node, position: { x: -200, y: -650 } } : node,
    );
    const after = toFlowEdges(joined, NONE, dragged, before);
    expect(after[0]?.data?.route.points[0]).toEqual({ x: 48, y: -460 });
    expect(after[1]).toBe(before[1]);
  });
});

describe('nested boundaries', () => {
  // 'vpc' and its content 'a' inside 'region', whose top-left corner is at -400, -400.
  const outer = addNode(content, { id: 'region', type: 'boundary', at: { x: 0, y: 0 } });
  const region = { x: -400, y: -400, width: 800, height: 800 };
  const nested = connect(setAttached(resizeNode(outer, 'region', region), 'region', true), {
    id: 'ab',
    source: 'a',
    target: 'b',
  });

  test('come outer first, each relative to the one around it', () => {
    const nodes = toFlowNodes(nested, NONE, []);
    expect(nodes.map(({ id }) => id)).toEqual(['region', 'vpc', 'a', 'b']);
    expect(nodes[1]).toMatchObject({ parentId: 'region', position: { x: 200, y: 250 } });
    expect(nodes[2]).toMatchObject({ parentId: 'vpc', position: { x: 120, y: 110 } });
  });

  test('keep arrows attached while the outer one is dragged', () => {
    const nodes = toFlowNodes(nested, NONE, []).map((node) =>
      node.id === 'region' ? { ...node, position: { x: -400, y: -1000 } } : node,
    );
    const [edge] = toFlowEdges(nested, NONE, nodes, []);
    expect(edge?.data?.route.points[0]).toEqual({ x: 40, y: -560 });
  });

  test('move once, however deep the reported nodes are', () => {
    const move = toMove(nested, [
      { id: 'a', position: { x: 120, y: 110 } },
      { id: 'region', position: { x: -380, y: -400 } },
    ]);
    expect(move).toEqual({ ids: new Set(['a', 'region']), delta: { x: 20, y: 0 } });
  });
});

describe('moves back from React Flow', () => {
  test('convert a relative position to an absolute delta', () => {
    const move = toMove(content, [{ id: 'a', position: { x: 150, y: 100 } }]);
    expect(move?.delta).toEqual({ x: 30, y: -10 });
  });

  test('of a boundary and its contents move everything once', () => {
    const move = toMove(content, [
      { id: 'a', position: { x: 120, y: 110 } },
      { id: 'vpc', position: { x: -100, y: -150 } },
    ]);
    expect(move?.delta).toEqual({ x: 100, y: 0 });
    const after = moveNodes(content, move?.ids ?? NONE, move?.delta ?? { x: 0, y: 0 });
    expect(after.nodes.find(({ id }) => id === 'a')?.x).toBe(20);
  });

  test('are ignored when nothing moved', () => {
    expect(toMove(content, [])).toBeNull();
    expect(toMove(content, [{ id: 'a', position: { x: 120, y: 110 } }])).toBeNull();
  });
});
