import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { openDB } from 'idb';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { addNode } from '../../domain/edit/nodes';
import { type DiagramContent, EMPTY_CONTENT } from '../../domain/model/diagram';
import type { Result } from '../../domain/model/result';
import { DiagramRepositoryIndexedDb } from './DiagramRepositoryIndexedDb';

const ONE_NODE: DiagramContent = addNode(EMPTY_CONTENT, {
  id: 'a',
  type: 'service',
  at: { x: 0, y: 0 },
});

function unwrap<T, E>(result: Result<T, E>): T {
  if (!result.ok) throw new Error(`Unexpected error ${JSON.stringify(result.error)}`);
  return result.value;
}

describe('DiagramRepositoryIndexedDb', () => {
  let clock: number;
  let nextId: number;
  const channels: BroadcastChannel[] = [];

  /** Each repository stands for one browser tab. */
  const openTab = (): DiagramRepositoryIndexedDb => {
    const channel = new BroadcastChannel('test');
    channels.push(channel);
    return new DiagramRepositoryIndexedDb(
      channel,
      () => `d${nextId++}`,
      () => clock++,
    );
  };

  beforeEach(() => {
    vi.stubGlobal('indexedDB', new IDBFactory());
    clock = 1000;
    nextId = 0;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    for (const channel of channels.splice(0)) channel.close();
  });

  test('stores a diagram that another tab can load', async () => {
    const created = unwrap(await openTab().create('Checkout', ONE_NODE));
    expect(created).toMatchObject({ name: 'Checkout', revision: 1 });
    expect(unwrap(await openTab().load(created.id))).toEqual(created);
  });

  test('loads a version 1 diagram with its boundaries detached', async () => {
    const tab = openTab();
    const { id } = unwrap(await tab.create('Old', EMPTY_CONTENT));
    const old = { id: 'a', type: 'service', label: 'A', x: 0, y: 0, width: 160, height: 80 };
    const database = await openDB('system-designer');
    const content = { nodes: [{ ...old, boundaryId: 'vpc' }], arrows: [] };
    await database.put('contents', { id, schemaVersion: 1, content });
    database.close();
    expect(unwrap(await tab.load(id)).content.nodes).toEqual([
      { ...old, attached: false, boundaryId: null },
    ]);
  });

  test('loads a version 3 diagram with JSON as a format, and without lines', async () => {
    const tab = openTab();
    const { id } = unwrap(await tab.create('Old', EMPTY_CONTENT));
    const base = { label: '', x: 0, y: 0, width: 200, height: 90, attached: false };
    const json = { ...base, id: 'a', boundaryId: null, type: 'json', text: '{}' };
    const boundary = { ...base, id: 'b', boundaryId: null, type: 'boundary' };
    const database = await openDB('system-designer');
    const content = { nodes: [json, boundary], arrows: [] };
    await database.put('contents', { id, schemaVersion: 3, content });
    database.close();
    expect(unwrap(await tab.load(id)).content).toEqual({
      nodes: [
        { ...json, type: 'format', language: 'json' },
        { ...boundary, outline: 'box' },
      ],
      arrows: [],
      lines: [],
    });
  });

  test('refuses a diagram saved by a newer version', async () => {
    const tab = openTab();
    const { id } = unwrap(await tab.create('New', EMPTY_CONTENT));
    const database = await openDB('system-designer');
    await database.put('contents', { id, schemaVersion: 10, content: { shapes: [] } });
    database.close();
    expect(await tab.load(id)).toEqual({ ok: false, error: { kind: 'newerVersion' } });
  });

  test('lists the most recently updated first', async () => {
    const tab = openTab();
    const first = unwrap(await tab.create('First', EMPTY_CONTENT));
    await tab.create('Second', EMPTY_CONTENT);
    await tab.save(first.id, ONE_NODE, 1);
    expect(unwrap(await tab.list()).map(({ name }) => name)).toEqual(['First', 'Second']);
  });

  test('saving raises the revision and refuses a stale one', async () => {
    const [one, two] = [openTab(), openTab()];
    const { id } = unwrap(await one.create('Checkout', EMPTY_CONTENT));
    expect(unwrap(await one.save(id, ONE_NODE, 1)).revision).toBe(2);
    expect(await two.save(id, EMPTY_CONTENT, 1)).toEqual({
      ok: false,
      error: { kind: 'conflict' },
    });
    expect(unwrap(await two.load(id)).content).toEqual(ONE_NODE);
  });

  test('exactly one of two simultaneous saves wins', async () => {
    const [one, two] = [openTab(), openTab()];
    const { id } = unwrap(await one.create('Checkout', EMPTY_CONTENT));
    const results = await Promise.all([one.save(id, ONE_NODE, 1), two.save(id, ONE_NODE, 1)]);
    expect(results.filter(({ ok }) => ok)).toHaveLength(1);
  });

  test('renaming keeps the revision, so it cannot conflict with a save', async () => {
    const tab = openTab();
    const { id } = unwrap(await tab.create('Checkout', EMPTY_CONTENT));
    expect(unwrap(await tab.rename(id, 'Payments'))).toMatchObject({
      name: 'Payments',
      revision: 1,
    });
    expect(unwrap(await tab.save(id, ONE_NODE, 1)).name).toBe('Payments');
  });

  test('a deleted diagram is not found by any operation', async () => {
    const tab = openTab();
    const { id } = unwrap(await tab.create('Checkout', EMPTY_CONTENT));
    unwrap(await tab.delete(id));
    const notFound = { ok: false, error: { kind: 'notFound' } };
    expect(await tab.load(id)).toEqual(notFound);
    expect(await tab.save(id, ONE_NODE, 1)).toEqual(notFound);
    expect(await tab.rename(id, 'x')).toEqual(notFound);
    expect(unwrap(await tab.list())).toEqual([]);
  });

  test('tells other tabs about changes, but not the tab that made them', async () => {
    const [one, two] = [openTab(), openTab()];
    const [ownChange, otherChange] = [vi.fn(), vi.fn()];
    one.onExternalChange(ownChange);
    two.onExternalChange(otherChange);
    const { id } = unwrap(await one.create('Checkout', EMPTY_CONTENT));
    await vi.waitFor(() => expect(otherChange).toHaveBeenCalledWith(id));
    expect(ownChange).not.toHaveBeenCalled();
  });

  test.each([
    ['QuotaExceededError', 'quotaExceeded'],
    ['SecurityError', 'unavailable'],
  ])('reports %s as %s, then recovers', async (name, kind) => {
    const working = indexedDB;
    vi.stubGlobal('indexedDB', {
      open: () => {
        throw new DOMException('failed', name);
      },
    });
    const tab = openTab();
    expect(await tab.list()).toEqual({ ok: false, error: { kind } });
    vi.stubGlobal('indexedDB', working);
    expect(await tab.list()).toEqual({ ok: true, value: [] });
  });
});
