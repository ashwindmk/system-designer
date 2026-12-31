import { IDBFactory } from 'fake-indexeddb';
import { openDB } from 'idb';
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { BackupCodecJson } from '../data/backup/BackupCodecJson';
import { DiagramRepositoryIndexedDb } from '../data/repository/DiagramRepositoryIndexedDb';
import { err } from '../domain/model/result';
import { MAX_BACKUP_BYTES } from '../domain/ports/BackupCodec';
import type { DiagramRepository, StorageError } from '../domain/ports/DiagramRepository';
import type { SettingsStore, ThemeChoice, ToolView } from '../domain/ports/SettingsStore';
import { DocumentSession, SAVE_DELAY_MS } from '../ui/editor/DocumentSession';
import { EditorViewModel } from '../ui/editor/EditorViewModel';
import { LibraryViewModel } from '../ui/library/LibraryViewModel';

const AT = { x: 0, y: 0 };
const QUOTA: StorageError = { kind: 'quotaExceeded' };

class SettingsInMemory implements SettingsStore {
  private last: string | null = null;
  theme = (): ThemeChoice => 'system';
  setTheme = (): void => undefined;
  toolView = (): ToolView => 'list';
  setToolView = (): void => undefined;
  lastOpened = (): string | null => this.last;
  setLastOpened = (id: string): void => {
    this.last = id;
  };
}

describe('saving and switching diagrams', () => {
  let nextId: number;
  const channels: BroadcastChannel[] = [];

  /** One browser tab, on the storage shared by all tabs. */
  const openTab = (settings = new SettingsInMemory()) => {
    const newId = (): string => `id${nextId++}`;
    const channel = new BroadcastChannel('session-test');
    channels.push(channel);
    const repository: DiagramRepository = new DiagramRepositoryIndexedDb(channel, newId, Date.now);
    const editor = new EditorViewModel(
      newId,
      (node) => node,
      {
        read: () => Promise.reject(new Error('Not used')),
      },
      {
        draw: () => Promise.reject(new Error('Not used')),
      },
    );
    const session = new DocumentSession(editor, repository, settings);
    const library = new LibraryViewModel(session, repository, settings, new BackupCodecJson());
    return {
      repository,
      editor,
      session,
      library,
      settings,
      save: () => session.getSnapshot().save.kind,
      nodes: () => editor.getSnapshot().content.nodes.length,
      storedNodes: async () => {
        const result = await repository.load(session.getSnapshot().id ?? '');
        return result.ok ? result.value.content.nodes.length : null;
      },
    };
  };
  type Tab = ReturnType<typeof openTab>;

  const startTab = async (settings?: SettingsInMemory): Promise<Tab> => {
    const tab = openTab(settings);
    await tab.library.start();
    return tab;
  };

  beforeEach(() => {
    vi.stubGlobal('indexedDB', new IDBFactory());
    nextId = 0;
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    for (const channel of channels.splice(0)) channel.close();
  });

  test('the first start creates an untitled diagram', async () => {
    const tab = await startTab();
    expect(tab.session.getSnapshot()).toMatchObject({ name: 'Untitled', save: { kind: 'saved' } });
    expect(tab.library.getSnapshot().diagrams).toHaveLength(1);
  });

  test('saves 500 ms after the first edit, even while editing continues', async () => {
    const tab = await startTab();
    const save = vi.spyOn(tab.repository, 'save');
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    tab.editor.add('service', AT);
    vi.advanceTimersByTime(SAVE_DELAY_MS - 100);
    tab.editor.add('cache', AT);
    expect(tab.save()).toBe('pending');
    expect(save).not.toHaveBeenCalled();
    vi.advanceTimersByTime(100);
    expect(save).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
    await vi.waitFor(() => expect(tab.save()).toBe('saved'));
    expect(await tab.storedNodes()).toBe(2);
  });

  test('an edit made during a save is saved afterwards', async () => {
    const tab = await startTab();
    tab.editor.add('service', AT);
    const flushed = tab.session.flush();
    tab.editor.add('cache', AT);
    expect(await flushed).toBe(true);
    expect(await tab.storedNodes()).toBe(2);
  });

  describe('a diagram saved by a newer version of the app', () => {
    const makeNewer = async (id: string | null): Promise<void> => {
      const database = await openDB('system-designer');
      const summary = await database.get('summaries', id ?? '');
      await database.put('summaries', { ...summary, revision: summary.revision + 1 });
      await database.put('contents', { id, schemaVersion: 99, content: {} });
      database.close();
    };

    test('is not opened at the start, and other diagrams still open', async () => {
      const tab = await startTab();
      tab.editor.add('service', AT);
      await tab.library.create();
      const { id } = tab.session.getSnapshot();
      await makeNewer(id);

      const old = await startTab(tab.settings);
      expect(old.save()).toBe('outdated');
      expect(old.nodes()).toBe(0);
      const other = old.library.getSnapshot().diagrams.find((diagram) => diagram.id !== id);
      await old.library.open(other?.id ?? '');
      expect(old.library.getSnapshot().confirmLeave).toBeNull();
      expect(old.nodes()).toBe(1);
      expect(old.save()).toBe('saved');
    });

    test('pauses saving in a tab that has it open, which can keep a copy', async () => {
      const [tab, other] = [await startTab(), openTab()];
      const { id } = tab.session.getSnapshot();
      tab.editor.add('service', AT);
      await tab.session.flush();
      await makeNewer(id);
      await other.repository.rename(id ?? '', 'Renamed');
      await vi.waitFor(() => expect(tab.save()).toBe('outdated'));
      tab.editor.add('cache', AT);
      expect(await tab.session.flush()).toBe(false);
      await tab.session.keepAsCopy();
      expect(tab.save()).toBe('saved');
      expect(await tab.storedNodes()).toBe(2);
    });
  });

  test('reopens the last used diagram', async () => {
    const settings = new SettingsInMemory();
    const tab = await startTab(settings);
    tab.editor.add('service', AT);
    const first = tab.session.getSnapshot().id;
    await tab.library.create();
    await tab.library.open(first ?? '');
    const again = await startTab(settings);
    expect(again.session.getSnapshot().id).toBe(first);
    expect(again.nodes()).toBe(1);
  });

  test('a failed save keeps the content and the next edit tries again', async () => {
    const tab = await startTab();
    vi.spyOn(tab.repository, 'save').mockResolvedValueOnce(err(QUOTA));
    tab.editor.add('service', AT);
    expect(await tab.session.flush()).toBe(false);
    expect(tab.session.getSnapshot().save).toEqual({ kind: 'failed', error: QUOTA });
    expect(tab.nodes()).toBe(1);
    tab.editor.add('cache', AT);
    expect(await tab.session.flush()).toBe(true);
    expect(await tab.storedNodes()).toBe(2);
  });

  test('works in memory when storage is unavailable, and stores once it is back', async () => {
    const tab = openTab();
    vi.spyOn(tab.repository, 'list').mockResolvedValueOnce(err({ kind: 'unavailable' }));
    await tab.library.start();
    expect(tab.save()).toBe('failed');
    tab.editor.add('service', AT);
    expect(await tab.session.flush()).toBe(true);
    expect(await tab.storedNodes()).toBe(1);
  });

  test('leaving unsaved changes needs confirmation', async () => {
    const tab = await startTab();
    const first = tab.session.getSnapshot().id;
    vi.spyOn(tab.repository, 'save').mockResolvedValue(err(QUOTA));
    tab.editor.add('service', AT);
    await tab.library.create();
    expect(tab.session.getSnapshot().id).toBe(first);
    tab.library.stay();
    expect(tab.library.getSnapshot().confirmLeave).toBeNull();
    expect(tab.nodes()).toBe(1);
    await tab.library.create();
    await tab.library.leaveAnyway();
    expect(tab.session.getSnapshot().id).not.toBe(first);
    expect(tab.nodes()).toBe(0);
  });

  test('renames open and other diagrams, ignoring blank names', async () => {
    const tab = await startTab();
    const first = tab.session.getSnapshot().id ?? '';
    await tab.library.create();
    const second = tab.session.getSnapshot().id ?? '';
    await tab.library.rename(first, ' One ');
    await tab.library.rename(second, 'Two');
    await tab.library.rename(second, '  ');
    expect(tab.session.getSnapshot().name).toBe('Two');
    const names = tab.library.getSnapshot().diagrams.map(({ name }) => name);
    expect(names.sort()).toEqual(['One', 'Two']);
  });

  test('deleting the open diagram moves to another, and the last one is replaced', async () => {
    const tab = await startTab();
    const first = tab.session.getSnapshot().id ?? '';
    await tab.library.create();
    const second = tab.session.getSnapshot().id ?? '';
    tab.editor.add('service', AT);
    await tab.library.delete(second);
    expect(tab.session.getSnapshot().id).toBe(first);
    await tab.library.delete(first);
    expect(tab.library.getSnapshot().diagrams).toHaveLength(1);
    expect(tab.session.getSnapshot()).toMatchObject({ name: 'Untitled', save: { kind: 'saved' } });
  });

  test('a backup opens as an additional diagram; a bad file changes nothing', async () => {
    const tab = await startTab();
    tab.editor.add('service', AT);
    const original = tab.session.getSnapshot().id;
    const { content } = tab.editor.getSnapshot();
    expect(await tab.library.openBackup(tab.library.toBackupFile())).toBe(true);
    expect(tab.session.getSnapshot().id).not.toBe(original);
    expect(tab.editor.getSnapshot().content).toEqual(content);
    expect(tab.library.getSnapshot().diagrams).toHaveLength(2);

    expect(await tab.library.openBackup(new Blob(['nope']))).toBe(false);
    expect(tab.library.getSnapshot().fileError).toEqual({ kind: 'notJson' });
    const large = new Blob([new Uint8Array(MAX_BACKUP_BYTES + 1)]);
    expect(await tab.library.openBackup(large)).toBe(false);
    expect(tab.library.getSnapshot().fileError).toEqual({ kind: 'tooLarge' });
    expect(tab.library.getSnapshot().diagrams).toHaveLength(2);
    expect(tab.editor.getSnapshot().content).toEqual(content);
  });

  describe('with the same diagram open in two tabs', () => {
    let one: Tab;
    let two: Tab;

    beforeEach(async () => {
      const settings = new SettingsInMemory();
      one = await startTab(settings);
      two = await startTab(settings);
      expect(two.session.getSnapshot().id).toBe(one.session.getSnapshot().id);
    });

    const conflict = async (): Promise<void> => {
      two.editor.add('cache', AT);
      two.editor.add('queue', AT);
      one.editor.add('service', AT);
      await one.session.flush();
      await vi.waitFor(() => expect(two.save()).toBe('conflict'));
    };

    test('a tab without edits shows the other version', async () => {
      one.editor.add('service', AT);
      await one.session.flush();
      await vi.waitFor(() => expect(two.nodes()).toBe(1));
      expect(two.save()).toBe('saved');
    });

    test('a tab with edits warns and never overwrites', async () => {
      await conflict();
      two.editor.add('client', AT);
      expect(await two.session.flush()).toBe(false);
      expect(two.nodes()).toBe(3);
      expect(await one.storedNodes()).toBe(1);
    });

    test('the conflict is found at the next save when the message is missed', async () => {
      vi.spyOn(two.repository, 'load').mockResolvedValue(err({ kind: 'unavailable' }));
      two.editor.add('cache', AT);
      one.editor.add('service', AT);
      await one.session.flush();
      expect(await two.session.flush()).toBe(false);
      expect(two.save()).toBe('conflict');
    });

    test('loading the other version replaces the content', async () => {
      await conflict();
      await two.session.loadOtherVersion();
      expect(two.nodes()).toBe(1);
      expect(two.save()).toBe('saved');
    });

    test('keeping a copy stores it separately and keeps undo', async () => {
      await conflict();
      await two.session.keepAsCopy();
      expect(two.session.getSnapshot()).toMatchObject({
        name: 'Untitled (copy)',
        save: { kind: 'saved' },
      });
      expect(await two.storedNodes()).toBe(2);
      expect(await one.storedNodes()).toBe(1);
      expect(two.editor.getSnapshot().canUndo).toBe(true);
    });

    test('a diagram deleted in the other tab can be kept as a copy', async () => {
      two.editor.add('cache', AT);
      await two.session.flush();
      await one.library.delete(one.session.getSnapshot().id ?? '');
      await vi.waitFor(() => expect(two.save()).toBe('deletedElsewhere'));
      await two.session.keepAsCopy();
      expect(await two.storedNodes()).toBe(1);
    });

    test('a rename in the other tab shows up', async () => {
      await one.library.rename(one.session.getSnapshot().id ?? '', 'Payments');
      await vi.waitFor(() => expect(two.session.getSnapshot().name).toBe('Payments'));
    });
  });
});
