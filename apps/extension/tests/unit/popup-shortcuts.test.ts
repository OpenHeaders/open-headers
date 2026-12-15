import { POPUP_SHORTCUTS, popupShortcutChord } from '@openheaders/ui/popup/shortcuts/popup-shortcuts';
import type { DictStorage, SettingScope } from '@openheaders/ui/workbench/settings/storage/adapter';
import {
  __resetStoreForTests,
  configureSettingsStorage,
  initSettingsStore,
  set as storeSet,
} from '@openheaders/ui/workbench/settings/store';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

// The registry is side-effect registered via the schema barrel import.
// The tests below do not reset the registry — they only reset the store
// so persisted chords start from their registered defaults.
import '@openheaders/ui/workbench/settings/schema';

class MemoryDictStorage implements DictStorage {
  state = new Map<SettingScope, Record<string, unknown>>();
  listeners = new Map<SettingScope, Set<(values: Record<string, unknown>) => void>>();

  async load(scope: SettingScope): Promise<Record<string, unknown>> {
    return { ...(this.state.get(scope) ?? {}) };
  }

  async save(scope: SettingScope, values: Record<string, unknown>): Promise<void> {
    this.state.set(scope, { ...values });
    const set = this.listeners.get(scope);
    if (set) for (const fn of set) fn({ ...values });
  }

  subscribe(scope: SettingScope, fn: (values: Record<string, unknown>) => void): () => void {
    let set = this.listeners.get(scope);
    if (!set) {
      set = new Set();
      this.listeners.set(scope, set);
    }
    set.add(fn);
    return () => set?.delete(fn);
  }
}

let memory: MemoryDictStorage;

beforeEach(async () => {
  __resetStoreForTests();
  memory = new MemoryDictStorage();
  configureSettingsStorage(memory);
  await initSettingsStore();
});

afterEach(() => {
  __resetStoreForTests();
});

describe('popup shortcuts registry', () => {
  it('registers every popup key with a non-empty default chord', () => {
    for (const def of POPUP_SHORTCUTS) {
      expect(popupShortcutChord(def.id)).not.toBe('');
    }
  });

  it('reads a rebind at once, and an empty chord as unbound', () => {
    storeSet('keyboard.popup.openWorkspace', 'n');
    expect(popupShortcutChord('open-workspace')).toBe('n');

    storeSet('keyboard.popup.openWorkspace', '');
    expect(popupShortcutChord('open-workspace')).toBe('');
  });

  it('holds the eleven keys of the home and no key of a table', () => {
    expect(POPUP_SHORTCUTS.map((def) => def.id).sort()).toEqual([
      'add-rule',
      'cycle-theme',
      'open-api-requests',
      'open-interceptor',
      'open-settings',
      'open-tour-guide',
      'open-workspace',
      'toggle-compact-mode',
      'toggle-rules-pause',
      'toggle-shortcuts-help',
      'toggle-surface',
    ]);
  });

  it('registry ids are unique', () => {
    const ids = POPUP_SHORTCUTS.map((def) => def.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
