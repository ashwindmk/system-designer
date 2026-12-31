import { describe, expect, test } from 'vitest';
import { connect } from '../../domain/edit/arrows';
import { setAttached } from '../../domain/edit/boundaries';
import { addLine, moveLineEnd } from '../../domain/edit/lines';
import { addDrawing, addImage, addNode, moveNodes, resizeNode } from '../../domain/edit/nodes';
import { type DiagramContent, EMPTY_CONTENT } from '../../domain/model/diagram';
import { NODE_TYPES } from '../../domain/model/nodeTypes';
import { BackupCodecJson } from './BackupCodecJson';

const codec = new BackupCodecJson();

const PICTURE = { source: 'data:image/png;base64,iVBORw0KGgo=', width: 100, height: 50 };
const DRAWN = `data:image/svg+xml;charset=utf-8,${encodeURIComponent("<svg>('~!*.-_)</svg>")}`;
const allTypes = NODE_TYPES.reduce<DiagramContent>((content, type, index) => {
  const at = { x: index * 60, y: 0 };
  if (type === 'mermaid') {
    const picture = { ...PICTURE, source: DRAWN };
    return addDrawing(content, { id: type, at, drawing: { text: 'pie', picture } });
  }
  return type === 'image'
    ? addImage(content, { id: type, at, picture: PICTURE })
    : addNode(content, { id: type, type, at });
}, EMPTY_CONTENT);
const connected = connect(setAttached(allTypes, 'boundary', true), {
  id: 'arrow',
  source: 'service',
  target: 'database',
});
const content = moveLineEnd(
  addLine(connected, { id: 'line', at: { x: 0, y: 900 } }),
  'line',
  'end',
  { kind: 'stuck', nodeId: 'cache', across: 0.25, down: 1 },
);

type Json = Record<string, unknown>;

/** A valid file with one change applied to its parsed form. */
function decodeWith(change: (file: Json, nodes: Json[], arrows: Json[]) => void) {
  const file = JSON.parse(codec.encode({ name: 'Checkout', content }));
  change(file, file.content.nodes, file.content.arrows);
  return codec.decode(JSON.stringify(file));
}

describe('BackupCodecJson', () => {
  test('a saved file opens as an identical diagram', () => {
    const backup = { name: 'Zahlung 支付 “A”', content };
    expect(codec.decode(codec.encode(backup))).toEqual({ ok: true, value: backup });
  });

  test('accepts an arrow to a boundary that now contains its other end', () => {
    const apart = [
      { id: 'vpc', type: 'boundary', at: { x: 0, y: 0 } } as const,
      { id: 'api', type: 'service', at: { x: 900, y: 0 } } as const,
    ].reduce<DiagramContent>(addNode, EMPTY_CONTENT);
    const joined = connect(setAttached(apart, 'vpc', true), {
      id: 'arrow',
      source: 'api',
      target: 'vpc',
    });
    const inside = moveNodes(joined, new Set(['api']), { x: -900, y: 0 });
    expect(inside.nodes[1]?.boundaryId).toBe('vpc');
    const backup = { name: 'Moved in', content: inside };
    expect(codec.decode(codec.encode(backup))).toEqual({ ok: true, value: backup });
  });

  test('opens a version 1 file with its boundaries detached', () => {
    const result = decodeWith((file, nodes) => {
      file.schemaVersion = 1;
      for (const node of nodes) delete node.attached;
    });
    const detached = { ...setAttached(content, 'boundary', false), lines: [] };
    expect(result).toEqual({ ok: true, value: { name: 'Checkout', content: detached } });
  });

  test('opens a version 3 file with JSON as a format, and boxes around boundaries', () => {
    const result = decodeWith((file, nodes) => {
      file.schemaVersion = 3;
      for (const node of nodes) {
        if (node.type === 'boundary') delete node.outline;
        if (node.type !== 'format') continue;
        node.type = 'json';
        delete node.language;
      }
    });
    const without = { ...content, lines: [] };
    expect(result).toEqual({ ok: true, value: { name: 'Checkout', content: without } });
  });

  const oldText = (version: number, fields: object) => {
    const texts = addNode(EMPTY_CONTENT, { id: 'a', type: 'text', at: { x: 0, y: 0 } });
    const file = JSON.parse(codec.encode({ name: 'Old', content: texts }));
    file.schemaVersion = version;
    delete file.content.nodes[0].align;
    Object.assign(file.content.nodes[0], fields);
    const result = codec.decode(JSON.stringify(file));
    return result.ok ? result.value.content.nodes[0] : result.error;
  };

  test('opens the texts of a version 6 file as regular and centred', () => {
    const node = oldText(6, { label: '# of 2 * 3 * 4' });
    expect(node).toMatchObject({ label: '\\# of 2 \\* 3 \\* 4', align: 'center' });
    expect(node).not.toHaveProperty('style');
  });

  test.each([
    ['regular', 'Orders'],
    ['h1', '# Orders'],
    ['h2', '## Orders'],
    ['h3', '### Orders'],
    ['h4', '#### Orders'],
    ['h5', '##### Orders'],
  ])('opens a text in the style %s of a version 7 file as "%s"', (style, label) => {
    const node = oldText(7, { label: 'Orders', style, align: 'right' });
    expect(node).toMatchObject({ label, align: 'right' });
    expect(node).not.toHaveProperty('style');
  });

  test.each([8, 9])('opens a version %i file unchanged', (version) => {
    const result = decodeWith((file) => Object.assign(file, { schemaVersion: version }));
    expect(result).toEqual(decodeWith(() => undefined));
    expect(result.ok).toBe(true);
  });

  test('allows 2,000 characters in a text and 500 in other labels', () => {
    expect(problemIn('text', { label: 'x'.repeat(2_000) })).toBeNull();
    expect(problemIn('text', { label: 'x'.repeat(2_001) })).toMatch(/\.label$/);
    expect(problemIn('service', { label: 'x'.repeat(501) })).toMatch(/\.label$/);
  });

  const nested = [
    { id: 'inner', type: 'boundary', at: { x: 0, y: 0 } } as const,
    { id: 'outer', type: 'boundary', at: { x: 0, y: 0 } } as const,
  ].reduce<DiagramContent>(addNode, EMPTY_CONTENT);
  const larger = { x: -500, y: -500, width: 1000, height: 1000 };
  const outerAttached = setAttached(resizeNode(nested, 'outer', larger), 'outer', true);

  test('nests the boundaries of a version 2 file', () => {
    expect(outerAttached.nodes[0]?.boundaryId).toBe('outer');
    const file = JSON.parse(codec.encode({ name: 'Old', content: outerAttached }));
    file.schemaVersion = 2;
    file.content.nodes[0].boundaryId = null;
    const result = codec.decode(JSON.stringify(file));
    expect(result).toEqual({ ok: true, value: { name: 'Old', content: outerAttached } });
  });

  test('rejects boundaries that contain each other', () => {
    const file = JSON.parse(codec.encode({ name: 'Loop', content: outerAttached }));
    file.content.nodes[0].attached = true;
    file.content.nodes[1].boundaryId = 'inner';
    expect(codec.decode(JSON.stringify(file))).toEqual({
      ok: false,
      error: { kind: 'invalid', path: 'nodes[0].boundaryId' },
    });
  });

  test('drops unknown fields', () => {
    const result = decodeWith((_file, nodes) => Object.assign(nodes[0] ?? {}, { extra: 1 }));
    expect(result).toEqual({ ok: true, value: { name: 'Checkout', content } });
  });

  test('rejects text that is not JSON', () => {
    expect(codec.decode('{')).toEqual({ ok: false, error: { kind: 'notJson' } });
  });

  test('rejects a file from a newer version', () => {
    const result = decodeWith((file) => Object.assign(file, { schemaVersion: 11 }));
    expect(result).toEqual({ ok: false, error: { kind: 'newerVersion', version: 11 } });
  });

  test.each(['null', '[]', '"text"', '3'])('rejects %s as a file', (source) => {
    expect(codec.decode(source)).toEqual({ ok: false, error: { kind: 'invalid', path: 'file' } });
  });

  test.each<[string, Json]>([
    ['app', { app: 'other' }],
    ['schemaVersion', { schemaVersion: 'one' }],
    ['name', { name: 5 }],
    ['content', { content: null }],
    ['nodes', { content: { nodes: {}, arrows: [] } }],
    ['nodes', { content: { nodes: Array(5001).fill({}), arrows: [] } }],
    ['arrows', { content: { nodes: [], arrows: null } }],
  ])('rejects a wrong %s', (path, change) => {
    const result = decodeWith((file) => Object.assign(file, change));
    expect(result).toEqual({ ok: false, error: { kind: 'invalid', path } });
  });

  // nodes[1] is the service.
  test.each<[string, Json]>([
    ['id', { id: '' }],
    ['id', { id: 'client' }],
    ['type', { type: 'spaceship' }],
    ['label', { label: 'x'.repeat(501) }],
    ['x', { x: null }],
    ['y', { y: 1_000_001 }],
    ['width', { width: 1 }],
    ['height', { height: 10_001 }],
    ['attached', { attached: true }],
    ['attached', { attached: undefined }],
    ['boundaryId', { boundaryId: 'missing' }],
    ['boundaryId', { boundaryId: 'database' }],
  ])('rejects a node with a wrong %s: %j', (field, change) => {
    const result = decodeWith((_file, nodes) => Object.assign(nodes[1] ?? {}, change));
    expect(result).toEqual({ ok: false, error: { kind: 'invalid', path: `nodes[1].${field}` } });
  });

  test.each<[string, Json]>([
    ['.line', { line: 'dotted' }],
    ['.direction', { direction: 'none' }],
    ['.id', { id: 'service' }],
    ['', { target: 'missing' }],
    ['', { target: 'service' }],
    ['', { target: 'text' }],
  ])('rejects an arrow wrong at "%s": %j', (field, change) => {
    const result = decodeWith((_file, _nodes, arrows) => Object.assign(arrows[0] ?? {}, change));
    expect(result).toEqual({ ok: false, error: { kind: 'invalid', path: `arrows[0]${field}` } });
  });

  test.each([
    'https://example.com/a.png',
    'data:image/svg+xml;base64,AAAA',
    'data:text/html;base64,AAAA',
    'data:image/png;base64,AAAA" onload="x',
    'data:image/png;base64,',
    null,
  ])('rejects a picture that is not embedded: %s', (source) => {
    const index = content.nodes.findIndex(({ type }) => type === 'image');
    const result = decodeWith((file) => {
      const { nodes } = file.content as { nodes: Json[] };
      Object.assign(nodes[index] ?? {}, { source });
    });
    const path = `nodes[${index}].source`;
    expect(result).toEqual({ ok: false, error: { kind: 'invalid', path } });
  });

  test.each([
    'https://example.com/a.svg',
    'data:text/html;charset=utf-8,%3Csvg%3E',
    'data:image/svg+xml;charset=utf-8,<svg>',
    'data:image/svg+xml;charset=utf-8,%3Csvg%3E" onload="x',
    'data:image/svg+xml;charset=utf-8,',
    PICTURE.source,
    null,
  ])('rejects a drawing that is not an embedded SVG: %s', (source) => {
    const index = content.nodes.findIndex(({ type }) => type === 'mermaid');
    const result = decodeWith((_file, nodes) => Object.assign(nodes[index] ?? {}, { source }));
    const path = `nodes[${index}].source`;
    expect(result).toEqual({ ok: false, error: { kind: 'invalid', path } });
  });

  test.each<[string, Json]>([
    ['.id', { id: 'service' }],
    ['.line', { line: 'dotted' }],
    ['.heads', { heads: 'oneWay' }],
    ['.label', { label: null }],
    ['.boundaryId', { boundaryId: 'service' }],
    ['.start.kind', { start: { kind: 'loose' } }],
    ['.start.x', { start: { kind: 'free', x: null, y: 0 } }],
    ['.start.across', { start: { kind: 'stuck', nodeId: 'cache', across: 1.1, down: 0 } }],
    ['.start.nodeId', { start: { kind: 'stuck', nodeId: 'missing', across: 0, down: 0 } }],
    ['.start.nodeId', { start: { kind: 'stuck', nodeId: 'text', across: 0, down: 0 } }],
  ])('rejects a line wrong at "%s": %j', (field, change) => {
    const result = decodeWith((file) => {
      const { lines } = file.content as { lines: Json[] };
      Object.assign(lines[0] ?? {}, change);
    });
    expect(result).toEqual({ ok: false, error: { kind: 'invalid', path: `lines[0]${field}` } });
  });

  /** The first problem found after changing the node of the given type. */
  const problemIn = (type: string, change: Json): string | null => {
    const result = decodeWith((_file, nodes) =>
      Object.assign(nodes.find((node) => node.type === type) ?? {}, change),
    );
    return result.ok || result.error.kind !== 'invalid' ? null : result.error.path;
  };

  test('rejects an unknown icon', () => {
    expect(problemIn('icon', { icon: 'toString' })).toMatch(/\.icon$/);
  });

  test.each(['format', 'code'])('rejects a %s block with wrong text or language', (type) => {
    expect(problemIn(type, { text: undefined })).toMatch(/\.text$/);
    expect(problemIn(type, { text: ' '.repeat(20_001) })).toMatch(/\.text$/);
    expect(problemIn(type, { language: type === 'code' ? 'json' : 'go' })).toMatch(/\.language$/);
  });

  test.each([
    ['.items', null],
    ['.items', Array.from({ length: 101 }, () => ({ text: 'a', done: false }))],
    ['.items[0]', ['a']],
    ['.items[0].text', [{ text: 'x'.repeat(501), done: false }]],
    ['.items[0].done', [{ text: 'a', done: 'yes' }]],
  ])('rejects requirements wrong at %s', (path, items) => {
    expect(problemIn('requirements', { items })?.endsWith(path)).toBe(true);
  });

  test('rejects an unknown text alignment', () => {
    expect(problemIn('text', { align: 'justify' })).toMatch(/\.align$/);
  });

  test('rejects an unknown outline', () => {
    expect(problemIn('boundary', { outline: 'star' })).toMatch(/\.outline$/);
  });

  test.each([
    ['.columns', null],
    ['.columns', Array.from({ length: 201 }, () => ({ name: 'a', dataType: '', key: 'none' }))],
    ['.columns[0]', ['id']],
    ['.columns[0].name', [{ dataType: '', key: 'none' }]],
    ['.columns[0].dataType', [{ name: 'a', dataType: 'x'.repeat(101), key: 'none' }]],
    ['.columns[0].key', [{ name: 'a', dataType: '', key: 'unique' }]],
  ])('rejects a table wrong at %s', (path, columns) => {
    expect(problemIn('table', { columns })?.endsWith(path)).toBe(true);
  });

  test('rejects two arrows with the same ends', () => {
    const result = decodeWith((_file, _nodes, arrows) => {
      arrows.push({ ...arrows[0], id: 'second' });
    });
    expect(result).toEqual({ ok: false, error: { kind: 'invalid', path: 'arrows[1]' } });
  });
});
