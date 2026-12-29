import { describe, expect, test } from 'vitest';
import {
  type DiagramContent,
  type DiagramNode,
  EMPTY_CONTENT,
  MAX_LABEL_LENGTH,
  type Point,
  picturesLength,
} from '../model/diagram';
import type { Language } from '../model/languages';
import { NODE_TYPE_SPECS, NODE_TYPES, type NodeType } from '../model/nodeTypes';
import { canConnect, connect, styleArrow } from './arrows';
import { setAttached } from './boundaries';
import { copy, paste } from './clipboard';
import {
  setCode,
  setDrawing,
  setIcon,
  setOutline,
  setPictureLabel,
  setRequirements,
  setTable,
  setText,
  setTextFormat,
  toggleRequirement,
} from './details';
import { addDrawing, addImage, addNode, moveNodes, remove, resizeNode, setLabel } from './nodes';

type Spec = readonly [
  id: string,
  type: Exclude<NodeType, 'image' | 'mermaid'>,
  x: number,
  y: number,
];

const build = (...specs: Spec[]): DiagramContent =>
  specs.reduce<DiagramContent>(
    (content, [id, type, x, y]) => addNode(content, { id, type, at: { x, y } }),
    EMPTY_CONTENT,
  );

const get = (content: DiagramContent, id: string): DiagramNode => {
  const node = content.nodes.find((candidate) => candidate.id === id);
  if (!node) throw new Error(`No node ${id}`);
  return node;
};

const position = (content: DiagramContent, id: string): Point => {
  const { x, y } = get(content, id);
  return { x, y };
};

const ids = (...values: string[]): ReadonlySet<string> => new Set(values);

const counter = (): (() => string) => {
  let next = 0;
  return () => `new${next++}`;
};

describe('adding nodes', () => {
  test.each(NODE_TYPES.filter((type) => type !== 'image' && type !== 'mermaid'))(
    '%s gets its default label and size, centred on the grid',
    (type) => {
      const node = get(build(['a', type, 203, 198]), 'a');
      const { initialLabel, size } = NODE_TYPE_SPECS[type];
      expect(node).toMatchObject({ type, label: initialLabel, ...size, boundaryId: null });
      expect(node.x % 10).toBe(0);
      expect(Math.abs(node.x + size.width / 2 - 203)).toBeLessThanOrEqual(5);
    },
  );
});

describe('moving nodes', () => {
  test('moves only the chosen nodes', () => {
    const before = build(['a', 'service', 0, 0], ['b', 'service', 300, 0], ['c', 'cache', 600, 0]);
    const after = moveNodes(before, ids('a', 'b'), { x: 10, y: 20 });
    expect(position(after, 'a')).toEqual({ x: -70, y: -20 });
    expect(position(after, 'b')).toEqual({ x: 230, y: -20 });
    expect(get(after, 'c')).toBe(get(before, 'c'));
  });

  test('returns the same object for no movement or unknown nodes', () => {
    const content = build(['a', 'service', 0, 0]);
    expect(moveNodes(content, ids('a'), { x: 0, y: 0 })).toBe(content);
    expect(moveNodes(content, ids('missing'), { x: 10, y: 0 })).toBe(content);
  });
});

describe('resizing nodes', () => {
  test('cannot shrink below the minimum size', () => {
    const after = resizeNode(build(['a', 'service', 0, 0]), 'a', {
      x: 0,
      y: 0,
      width: 1,
      height: 1,
    });
    expect(get(after, 'a')).toMatchObject(NODE_TYPE_SPECS.service.minSize);
  });

  test('returns the same object when nothing changes or the node is unknown', () => {
    const content = build(['a', 'service', 0, 0]);
    expect(resizeNode(content, 'a', get(content, 'a'))).toBe(content);
    expect(resizeNode(content, 'missing', { x: 0, y: 0, width: 200, height: 200 })).toBe(content);
  });
});

describe('labels', () => {
  const content = connect(build(['a', 'service', 0, 0], ['b', 'service', 300, 0]), {
    id: 'ab',
    source: 'a',
    target: 'b',
  });

  test('are trimmed and set on nodes and arrows', () => {
    expect(get(setLabel(content, 'a', ' Orders '), 'a').label).toBe('Orders');
    expect(setLabel(content, 'ab', 'HTTP').arrows[0]?.label).toBe('HTTP');
  });

  test('are cut at the maximum length', () => {
    const after = setLabel(content, 'a', 'x'.repeat(MAX_LABEL_LENGTH + 1));
    expect(get(after, 'a').label).toHaveLength(MAX_LABEL_LENGTH);
  });

  test('return the same object when unchanged or unknown', () => {
    expect(setLabel(content, 'a', 'Service')).toBe(content);
    expect(setLabel(content, 'missing', 'x')).toBe(content);
  });
});

describe('arrows', () => {
  const nodes = build(
    ['a', 'service', 0, 0],
    ['b', 'database', 300, 0],
    ['note', 'text', 600, 0],
    ['vpc', 'boundary', 0, 0],
  );
  const connected = connect(nodes, { id: 'ab', source: 'a', target: 'b' });

  test('connect two nodes as solid and one-way', () => {
    expect(connected.arrows).toEqual([
      { id: 'ab', source: 'a', target: 'b', label: '', line: 'solid', direction: 'oneWay' },
    ]);
  });

  test.each([
    ['itself', 'a', 'a'],
    ['text', 'a', 'note'],
    ['from text', 'note', 'a'],
    ['its own boundary', 'a', 'vpc'],
    ['its own contents', 'vpc', 'a'],
    ['the same target twice', 'a', 'b'],
    ['a missing node', 'a', 'missing'],
  ])('cannot connect a node to %s', (_case, source, target) => {
    expect(canConnect(connected, source, target)).toBe(false);
    expect(connect(connected, { id: 'x', source, target })).toBe(connected);
  });

  test('can run in both directions and reach a boundary from outside', () => {
    expect(canConnect(connected, 'b', 'a')).toBe(true);
    expect(canConnect(connected, 'b', 'vpc')).toBe(true);
  });

  test('change style, or return the same object when unchanged', () => {
    const styled = styleArrow(connected, 'ab', { line: 'dashed', direction: 'twoWay' });
    expect(styled.arrows[0]).toMatchObject({ line: 'dashed', direction: 'twoWay' });
    expect(styleArrow(connected, 'ab', { line: 'solid' })).toBe(connected);
    expect(styleArrow(connected, 'missing', { line: 'dashed' })).toBe(connected);
  });

  test('are removed with either of their nodes', () => {
    expect(remove(connected, ids('a')).arrows).toEqual([]);
    expect(remove(connected, ids('b')).arrows).toEqual([]);
  });

  test('can be removed alone', () => {
    const after = remove(connected, ids('ab'));
    expect(after.arrows).toEqual([]);
    expect(after.nodes).toHaveLength(4);
    expect(remove(connected, ids('missing'))).toBe(connected);
  });
});

describe('icons', () => {
  const content = build(['a', 'icon', 0, 0], ['b', 'service', 300, 0]);

  test('can be replaced', () => {
    expect(get(content, 'a')).toMatchObject({ icon: 'user' });
    expect(get(setIcon(content, 'a', 'lock'), 'a')).toMatchObject({ icon: 'lock', label: '' });
  });

  test('start without text, four grid steps wide and high', () => {
    expect(get(content, 'a')).toMatchObject({ label: '', width: 40, height: 40 });
  });

  test('take the size that fits their text, staying centred', () => {
    const sizeFor = () => ({ width: 80, height: 58 });
    const before = get(content, 'a');
    const after = get(setPictureLabel(content, 'a', ' Orders ', sizeFor), 'a');
    expect(after).toMatchObject({ label: 'Orders', width: 80, height: 58, y: before.y });
    expect(after.x).toBe(before.x - 20);
    expect(setPictureLabel(content, 'a', ' ', sizeFor)).toBe(content);
    expect(setPictureLabel(content, 'b', 'Orders', sizeFor)).toBe(content);
  });

  test('return the same object when unchanged, unknown or not an icon', () => {
    expect(setIcon(content, 'a', 'user')).toBe(content);
    expect(setIcon(content, 'b', 'lock')).toBe(content);
    expect(setIcon(content, 'missing', 'lock')).toBe(content);
  });
});

describe('images', () => {
  const add = (width: number, height: number): DiagramContent =>
    addImage(EMPTY_CONTENT, {
      id: 'a',
      at: { x: 0, y: 0 },
      picture: { source: 'data:image/png;base64,AAAA', width, height },
    });

  test.each([
    ['large ones are reduced', 2000, 1000, 320, 160],
    ['tall ones too', 500, 1000, 160, 320],
    ['small ones keep their size', 100, 60, 100, 60],
    ['tiny ones can still be grabbed', 2000, 10, 320, 40],
  ])('keep their proportions: %s', (_case, width, height, shownWidth, shownHeight) => {
    expect(get(add(width, height), 'a')).toMatchObject({
      label: '',
      width: shownWidth,
      height: shownHeight,
    });
  });

  test('take the size that fits their text', () => {
    const after = setPictureLabel(add(320, 160), 'a', 'Login', () => ({ width: 320, height: 178 }));
    expect(get(after, 'a')).toMatchObject({ label: 'Login', width: 320, height: 178 });
  });

  test('join the attached boundary they are dropped in', () => {
    const boundary = setAttached(build(['b', 'boundary', 0, 0]), 'b', true);
    const picture = { source: 'data:image/png;base64,AAAA', width: 100, height: 100 };
    const after = addImage(boundary, { id: 'a', at: { x: 0, y: 0 }, picture });
    expect(get(after, 'a').boundaryId).toBe('b');
  });
});

describe('drawings', () => {
  const picture = (width: number, height: number) => ({ source: `${width}`, width, height });
  const add = (width: number, height: number): DiagramContent =>
    addDrawing(EMPTY_CONTENT, {
      id: 'a',
      at: { x: 0, y: 0 },
      drawing: { text: 'flowchart', picture: picture(width, height) },
    });
  const keepSize = (_node: DiagramNode, before: DiagramNode) => before;

  test.each([
    ['large ones are reduced', 1280, 320, 640, 160],
    ['tall ones too', 320, 1280, 160, 640],
    ['small ones keep their size', 200, 90, 200, 90],
  ])('keep their proportions: %s', (_case, width, height, shownWidth, shownHeight) => {
    expect(get(add(width, height), 'a')).toMatchObject({
      type: 'mermaid',
      text: 'flowchart',
      width: shownWidth,
      height: shownHeight,
    });
  });

  test('keep their place and width when changed, and follow the new proportions', () => {
    const before = add(200, 100);
    const contents = { label: ' Login ', text: 'pie', picture: picture(400, 100) };
    const after = get(setDrawing(before, 'a', contents, keepSize), 'a');
    const { x, y } = get(before, 'a');
    expect(after).toMatchObject({ label: 'Login', text: 'pie', source: '400', x, y });
    expect(after).toMatchObject({ width: 200, height: 50 });
  });

  test('stay the same object when nothing changes', () => {
    const before = add(200, 100);
    const contents = { label: '', text: 'flowchart', picture: picture(200, 100) };
    expect(setDrawing(before, 'a', contents, keepSize)).toBe(before);
  });

  test('count as pictures', () => {
    expect(picturesLength(add(200, 100))).toBe(3);
  });
});

describe('tables', () => {
  const content = build(['a', 'table', 0, 0], ['b', 'service', 300, 0]);
  const small = () => ({ width: 10, height: 10 });
  const column = (name: string, dataType = 'text') => ({ name, dataType, key: 'none' as const });

  test('drop unnamed columns, trim text and keep the order', () => {
    const columns = [column(' b '), column('  '), column('a', ' int ')];
    const node = get(setTable(content, 'a', { label: ' orders ', columns }, small), 'a');
    expect(node).toMatchObject({
      label: 'orders',
      columns: [column('b'), column('a', 'int')],
    });
  });

  test('grow to fit but never shrink', () => {
    const table = { label: 'orders', columns: [] };
    const { width, height } = get(content, 'a');
    expect(get(setTable(content, 'a', table, small), 'a')).toMatchObject({ width, height });
    const grown = setTable(content, 'a', table, () => ({ width: 500, height: 10 }));
    expect(get(grown, 'a')).toMatchObject({ width: 500, height });
  });

  test('return the same object when unchanged, unknown or not a table', () => {
    const { label } = NODE_TYPE_SPECS.table;
    const same = {
      label: 'table_name',
      columns: [{ name: 'id', dataType: 'uuid', key: 'primary' as const }],
    };
    expect(setTable(content, 'a', same, () => ({ width: 900, height: 900 }))).toBe(content);
    expect(setTable(content, 'b', { label, columns: [] }, small)).toBe(content);
    expect(setTable(content, 'missing', { label, columns: [] }, small)).toBe(content);
  });
});

describe('requirements', () => {
  const content = build(['a', 'requirements', 0, 0], ['b', 'service', 500, 0]);
  const small = () => ({ width: 10, height: 10 });
  const item = (text: string, done = false) => ({ text, done });

  test('drop empty items, trim text, keep the order and grow to fit', () => {
    const next = { label: ' Goals ', items: [item(' b ', true), item('  '), item('a')] };
    const node = get(
      setRequirements(content, 'a', next, () => ({ width: 10, height: 300 })),
      'a',
    );
    expect(node).toMatchObject({
      label: 'Goals',
      items: [item('b', true), item('a')],
      width: NODE_TYPE_SPECS.requirements.size.width,
      height: 300,
    });
  });

  test('tick one item and leave the rest', () => {
    const two = { label: 'Goals', items: [item('a'), item('b')] };
    const listed = setRequirements(content, 'a', two, small);
    const ticked = toggleRequirement(listed, 'a', 1);
    expect(get(ticked, 'a')).toMatchObject({ items: [item('a'), item('b', true)] });
    expect(toggleRequirement(ticked, 'a', 1)).toEqual(listed);
  });

  test('return the same object when unchanged, unknown or not requirements', () => {
    const same = { label: 'Requirements', items: [item('First requirement')] };
    expect(setRequirements(content, 'a', same, small)).toBe(content);
    expect(setRequirements(content, 'b', same, small)).toBe(content);
    expect(setRequirements(content, 'missing', same, small)).toBe(content);
    expect(toggleRequirement(content, 'a', 1)).toBe(content);
    expect(toggleRequirement(content, 'b', 0)).toBe(content);
  });
});

describe('format and code blocks', () => {
  const content = build(['a', 'format', 0, 0], ['c', 'code', 0, 300], ['b', 'service', 300, 0]);
  const small = () => ({ width: 10, height: 10 });
  const block = (language: Language, text: string, label = 'Order') => ({ label, language, text });

  test('tidy JSON and grow to fit', () => {
    const json = block('json', '{"id":2}', ' Order ');
    const node = get(
      setCode(content, 'a', json, () => ({ width: 10, height: 500 })),
      'a',
    );
    expect(node).toMatchObject({
      label: 'Order',
      text: '{\n  "id": 2\n}',
      width: NODE_TYPE_SPECS.format.size.width,
      height: 500,
    });
  });

  test('keep every other language as typed', () => {
    const text = '{"id":2}\n\t x ';
    expect(get(setCode(content, 'a', block('graphql', text), small), 'a')).toMatchObject({
      language: 'graphql',
      text,
    });
    expect(get(setCode(content, 'c', block('python', text), small), 'c')).toMatchObject({
      language: 'python',
      text,
    });
  });

  test('refuse a language of the other type', () => {
    expect(setCode(content, 'a', block('python', ''), small)).toBe(content);
    expect(setCode(content, 'c', block('json', ''), small)).toBe(content);
  });

  test('return the same object when only the spacing differs, or for other nodes', () => {
    expect(setCode(content, 'a', block('json', '{"id":1}', 'Payload'), small)).toBe(content);
    expect(setCode(content, 'b', block('json', ''), small)).toBe(content);
    expect(setCode(content, 'missing', block('json', ''), small)).toBe(content);
  });
});

describe('plain shapes', () => {
  test('become a box, round or cloud and keep everything else', () => {
    const content = build(['a', 'box', 0, 0], ['b', 'service', 300, 0]);
    const joined = connect(content, { id: 'arrow', source: 'a', target: 'b' });
    const cloud = setOutline(joined, 'a', 'cloud');
    expect(get(cloud, 'a')).toEqual({ ...get(joined, 'a'), type: 'cloud' });
    expect(cloud.arrows).toBe(joined.arrows);
    expect(get(setOutline(cloud, 'a', 'box'), 'a')).toEqual(get(joined, 'a'));
    expect(setOutline(cloud, 'a', 'cloud')).toBe(cloud);
    expect(setOutline(joined, 'b', 'round')).toBe(joined);
  });

  test('grow when they are too small for the new shape', () => {
    const small = resizeNode(build(['a', 'box', 0, 0]), 'a', { x: 0, y: 0, width: 40, height: 40 });
    expect(get(setOutline(small, 'a', 'round'), 'a')).toMatchObject({ width: 40, height: 40 });
    expect(get(setOutline(small, 'a', 'cloud'), 'a')).toMatchObject({ width: 80, height: 60 });
  });
});

describe('texts', () => {
  const plain = build(['a', 'text', 0, 0]);
  const before = get(plain, 'a');
  const needs = (width: number, height: number) => () => ({ width, height });

  test.each([
    ['left', before.x],
    ['center', before.x - 50],
    ['right', before.x - 100],
  ] as const)('aligned %s grow away from that side', (align, x) => {
    const aligned = setTextFormat(plain, 'a', { align }, needs(260, 90));
    expect(get(aligned, 'a')).toEqual({ ...before, align });
    const grown = { x, y: before.y, width: 260, height: 90 };
    const heading = setTextFormat(aligned, 'a', { style: 'h1' }, needs(260, 90));
    expect(get(heading, 'a')).toEqual({ ...before, ...grown, align, style: 'h1' });
    const renamed = setText(aligned, 'a', ' Orders ', needs(260, 90));
    expect(get(renamed, 'a')).toEqual({ ...before, ...grown, align, label: 'Orders' });
  });

  test('never shrink', () => {
    const heading = setTextFormat(plain, 'a', { style: 'h5' }, needs(20, 10));
    expect(get(heading, 'a')).toEqual({ ...before, style: 'h5' });
  });

  test('stay the same object without a change, and other shapes have no style', () => {
    expect(setTextFormat(plain, 'a', { style: 'regular', align: 'center' }, needs(9, 9))).toBe(
      plain,
    );
    expect(setText(plain, 'a', before.label, needs(900, 9))).toBe(plain);
    const service = build(['a', 'service', 0, 0]);
    expect(setTextFormat(service, 'a', { style: 'h1' }, needs(900, 9))).toBe(service);
    expect(setText(service, 'a', 'x', needs(900, 9))).toBe(service);
  });
});

describe('boundaries', () => {
  // Boundary 'vpc' covers x -200..200 and y -150..150.
  const detached = build(
    ['a', 'service', 0, 0],
    ['vpc', 'boundary', 0, 0],
    ['out', 'service', 500, 0],
  );
  const inside = setAttached(detached, 'vpc', true);

  test('change only their outline, or return the same object', () => {
    const round = setOutline(inside, 'vpc', 'round');
    expect(get(round, 'vpc')).toEqual({ ...get(inside, 'vpc'), outline: 'round' });
    expect(get(round, 'a')).toBe(get(inside, 'a'));
    expect(setOutline(inside, 'vpc', 'box')).toBe(inside);
    expect(setOutline(inside, 'a', 'round')).toBe(inside);
    expect(setOutline(inside, 'missing', 'round')).toBe(inside);
  });

  test('contain what lies in their rectangle, whatever their outline', () => {
    const cloud = setOutline(inside, 'vpc', 'cloud');
    const cornered = addNode(cloud, { id: 'corner', type: 'service', at: { x: -190, y: -140 } });
    expect(get(cornered, 'corner').boundaryId).toBe('vpc');
  });

  test('are detached at first and move alone', () => {
    const later = addNode(detached, { id: 'late', type: 'cache', at: { x: 50, y: 0 } });
    const after = moveNodes(later, ids('vpc'), { x: 100, y: 0 });
    expect(get(after, 'vpc').x).toBe(-100);
    expect(position(after, 'a')).toEqual(position(detached, 'a'));
    expect(position(after, 'late')).toEqual(position(later, 'late'));
  });

  test('take in the nodes inside when attached and let go when detached', () => {
    expect(get(inside, 'a').boundaryId).toBe('vpc');
    expect(get(inside, 'out').boundaryId).toBeNull();
    expect(setAttached(inside, 'vpc', false)).toEqual(detached);
  });

  test('attaching returns the same object when nothing changes', () => {
    expect(setAttached(inside, 'vpc', true)).toBe(inside);
    expect(setAttached(inside, 'a', true)).toBe(inside);
    expect(setAttached(inside, 'missing', true)).toBe(inside);
  });

  test('own nodes added inside them while attached', () => {
    const content = addNode(inside, { id: 'late', type: 'cache', at: { x: 50, y: 0 } });
    expect(get(content, 'late').boundaryId).toBe('vpc');
  });

  test('own nodes dragged in and release nodes dragged out', () => {
    expect(get(moveNodes(inside, ids('out'), { x: -400, y: 0 }), 'out').boundaryId).toBe('vpc');
    expect(get(moveNodes(inside, ids('a'), { x: 500, y: 0 }), 'a').boundaryId).toBeNull();
  });

  test('move their contents once, even when the contents are selected too', () => {
    const before = position(inside, 'a');
    for (const selected of [ids('vpc'), ids('vpc', 'a')]) {
      const after = moveNodes(inside, selected, { x: 100, y: 0 });
      expect(position(after, 'a')).toEqual({ x: before.x + 100, y: before.y });
      expect(get(after, 'a').boundaryId).toBe('vpc');
    }
  });

  test('do not capture nodes they are moved over', () => {
    const after = moveNodes(inside, ids('vpc'), { x: 500, y: 0 });
    expect(get(after, 'out').boundaryId).toBeNull();
  });

  test('capture and release nodes when resized', () => {
    const wide = resizeNode(inside, 'vpc', { x: -200, y: -150, width: 900, height: 300 });
    expect(get(wide, 'out').boundaryId).toBe('vpc');
    const small = resizeNode(wide, 'vpc', { x: -200, y: -150, width: 120, height: 80 });
    expect(get(small, 'a').boundaryId).toBeNull();
  });

  test('the smallest wins when they overlap', () => {
    const shrunk = resizeNode(
      build(['big', 'boundary', 0, 0], ['small', 'boundary', 0, 0]),
      'small',
      { x: -100, y: -100, width: 200, height: 200 },
    );
    const attached = setAttached(setAttached(shrunk, 'big', true), 'small', true);
    const content = addNode(attached, { id: 'a', type: 'service', at: { x: 0, y: 0 } });
    expect(get(content, 'a').boundaryId).toBe('small');
  });

  test('leave their contents in place when removed', () => {
    const after = remove(inside, ids('vpc'));
    expect(position(after, 'a')).toEqual(position(inside, 'a'));
    expect(get(after, 'a').boundaryId).toBeNull();
  });
});

describe('nested boundaries', () => {
  const size = (content: DiagramContent, id: string, half: number): DiagramContent =>
    resizeNode(content, id, { x: -half, y: -half, width: 2 * half, height: 2 * half });
  const attach = (content: DiagramContent, ...names: string[]): DiagramContent =>
    names.reduce((current, id) => setAttached(current, id, true), content);
  const owners = (content: DiagramContent): Record<string, string | null> =>
    Object.fromEntries(content.nodes.map((node) => [node.id, node.boundaryId]));

  const loose = (['region', 'vpc', 'subnet'] as const).reduce(
    (content, id, index) => size(content, id, 400 - index * 100),
    build(
      ['subnet', 'boundary', 0, 0],
      ['a', 'service', 0, 0],
      ['region', 'boundary', 0, 0],
      ['vpc', 'boundary', 0, 0],
    ),
  );
  const nested = attach(loose, 'region', 'vpc', 'subnet');

  test('each belongs to the next attached one around it', () => {
    expect(owners(nested)).toEqual({ subnet: 'vpc', a: 'subnet', region: null, vpc: 'region' });
    expect(owners(attach(loose, 'region', 'subnet'))).toEqual({
      subnet: 'region',
      a: 'subnet',
      region: null,
      vpc: 'region',
    });
  });

  test('moving the outer one moves everything inside once, at any depth', () => {
    const after = moveNodes(nested, ids('region', 'a'), { x: 50, y: 20 });
    for (const { id, x, y } of nested.nodes) {
      expect(position(after, id)).toEqual({ x: x + 50, y: y + 20 });
    }
    expect(owners(after)).toEqual(owners(nested));
  });

  test('moving an inner one leaves the outer one, and leaving it is released', () => {
    const after = moveNodes(nested, ids('vpc'), { x: 1000, y: 0 });
    expect(position(after, 'region')).toEqual(position(nested, 'region'));
    expect(position(after, 'a').x).toBe(get(nested, 'a').x + 1000);
    expect(owners(after)).toEqual({ subnet: 'vpc', a: 'subnet', region: null, vpc: null });
  });

  test('must fit entirely to be inside', () => {
    expect(get(moveNodes(nested, ids('vpc'), { x: 100, y: 0 }), 'vpc').boundaryId).toBe('region');
    expect(get(moveNodes(nested, ids('vpc'), { x: 110, y: 0 }), 'vpc').boundaryId).toBeNull();
  });

  test('of equal size never contain each other', () => {
    const twins = attach(build(['one', 'boundary', 0, 0], ['two', 'boundary', 0, 0]), 'one', 'two');
    expect(owners(twins)).toEqual({ one: null, two: null });
  });

  test('swap roles when the inner one is made larger', () => {
    expect(owners(size(nested, 'vpc', 500))).toEqual({
      subnet: 'region',
      a: 'subnet',
      region: 'vpc',
      vpc: null,
    });
  });

  test('hand their contents to the next one when removed or detached', () => {
    const expected = { subnet: 'region', a: 'subnet', region: null };
    expect(owners(remove(nested, ids('vpc')))).toEqual(expected);
    expect(owners(setAttached(nested, 'vpc', false))).toEqual({ ...expected, vpc: 'region' });
  });

  test('are copied with everything inside', () => {
    const { content, pasted } = paste(
      EMPTY_CONTENT,
      copy(nested, ids('region')),
      { x: 0, y: 0 },
      counter(),
    );
    expect(pasted.size).toBe(4);
    expect(content.nodes.map(({ boundaryId }) => boundaryId !== null)).toEqual([
      true,
      true,
      false,
      true,
    ]);
  });

  test('cannot be connected to what is inside them', () => {
    expect(canConnect(nested, 'region', 'subnet')).toBe(false);
    expect(canConnect(nested, 'a', 'vpc')).toBe(false);
  });
});

describe('copy and paste', () => {
  const base = build(
    ['vpc', 'boundary', 0, 0],
    ['a', 'service', -100, 0],
    ['b', 'cache', 100, 0],
    ['c', 'queue', 600, 0],
  );
  const attached = setAttached(base, 'vpc', true);
  const content = connect(connect(attached, { id: 'ab', source: 'a', target: 'b' }), {
    id: 'bc',
    source: 'b',
    target: 'c',
  });

  test('keeps contents and the arrows between copied nodes, with new IDs', () => {
    const { content: after, pasted } = paste(
      content,
      copy(content, ids('vpc')),
      { x: 20, y: 20 },
      counter(),
    );
    expect(pasted.size).toBe(3);
    expect(after.nodes).toHaveLength(7);
    expect(after.arrows).toHaveLength(3);

    const added = after.nodes.filter((node) => pasted.has(node.id));
    const boundary = added.find((node) => node.type === 'boundary');
    expect(added.filter((node) => node.boundaryId === boundary?.id)).toHaveLength(2);
    const arrow = after.arrows.at(-1);
    expect(pasted.has(arrow?.source ?? '') && pasted.has(arrow?.target ?? '')).toBe(true);
  });

  test('gives a node pasted without its boundary the boundary under it', () => {
    const clip = copy(content, ids('a'));
    const near = paste(content, clip, { x: 20, y: 20 }, counter());
    expect(get(near.content, 'new0').boundaryId).toBe('vpc');
    const far = paste(content, clip, { x: 2000, y: 0 }, counter());
    expect(get(far.content, 'new0').boundaryId).toBeNull();
  });

  test('pasting nothing returns the same object', () => {
    expect(paste(content, EMPTY_CONTENT, { x: 0, y: 0 }, counter()).content).toBe(content);
  });
});
