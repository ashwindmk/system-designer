import { describe, expect, test } from 'vitest';
import { SettingsStoreLocal } from './SettingsStoreLocal';

function memoryStorage(): Storage {
  const values = new Map<string, string>();
  return {
    get length() {
      return values.size;
    },
    clear: () => values.clear(),
    getItem: (key) => values.get(key) ?? null,
    key: (index) => [...values.keys()][index] ?? null,
    removeItem: (key) => {
      values.delete(key);
    },
    setItem: (key, value) => {
      values.set(key, value);
    },
  };
}

describe('SettingsStoreLocal', () => {
  test('remembers settings between instances', () => {
    const storage = memoryStorage();
    const first = new SettingsStoreLocal(() => storage);
    expect(first.theme()).toBe('system');
    expect(first.toolView()).toBe('list');
    expect(first.lastOpened()).toBeNull();
    first.setTheme('dark');
    first.setToolView('icons');
    first.setLastOpened('d1');
    const second = new SettingsStoreLocal(() => storage);
    expect(second.theme()).toBe('dark');
    expect(second.toolView()).toBe('icons');
    expect(second.lastOpened()).toBe('d1');
  });

  test('ignores an unknown stored theme or view', () => {
    const storage = memoryStorage();
    storage.setItem('system-designer.theme', 'neon');
    storage.setItem('system-designer.tool-view', 'tiles');
    const settings = new SettingsStoreLocal(() => storage);
    expect(settings.theme()).toBe('system');
    expect(settings.toolView()).toBe('list');
  });

  test('uses defaults when storage is blocked', () => {
    const settings = new SettingsStoreLocal(() => {
      throw new DOMException('blocked', 'SecurityError');
    });
    settings.setTheme('dark');
    settings.setToolView('icons');
    settings.setLastOpened('d1');
    expect(settings.theme()).toBe('system');
    expect(settings.toolView()).toBe('list');
    expect(settings.lastOpened()).toBeNull();
  });
});
