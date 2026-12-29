/**
 * The logger follows `data.logLevel` wherever the settings store is
 * started: a page through `SettingsProvider`, the worker through its
 * own bootstrap. The level is the setting's from the call on, the
 * stored value once the store has read it, and every change after —
 * this context's or another's.
 */

import { logger } from '@openheaders/core/utils';
import { SettingsProvider } from '@openheaders/ui/workbench/settings';
import { followLogLevelSetting } from '@openheaders/ui/workbench/settings/logger-level';
import type { DictStorage, SettingScope } from '@openheaders/ui/workbench/settings/storage/adapter';
import {
  __resetStoreForTests,
  configureSettingsStorage,
  initSettingsStore,
  set as storeSet,
} from '@openheaders/ui/workbench/settings/store';
import { cleanup, render, waitFor } from '@testing-library/react';
import { bootstrapSettings } from '@utils/settings-bootstrap';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

class MemoryDictStorage implements DictStorage {
  state = new Map<SettingScope, Record<string, unknown>>();
  private listeners = new Map<SettingScope, Set<(values: Record<string, unknown>) => void>>();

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

beforeEach(() => {
  __resetStoreForTests();
  memory = new MemoryDictStorage();
  configureSettingsStorage(memory);
});

afterEach(() => {
  cleanup();
  __resetStoreForTests();
  logger.setLevel('info');
});

describe('followLogLevelSetting', () => {
  it("sets the setting's default before the store has read anything", () => {
    logger.setLevel('debug');

    followLogLevelSetting();

    expect(logger.getLevel()).toBe('info');
  });

  it('takes the stored level once the store has read it', async () => {
    memory.state.set('user', { 'data.logLevel': 'debug' });
    followLogLevelSetting();

    await initSettingsStore();

    expect(logger.getLevel()).toBe('debug');
  });

  it('follows a change made in this context', async () => {
    await initSettingsStore();
    followLogLevelSetting();

    storeSet('data.logLevel', 'warn');

    expect(logger.getLevel()).toBe('warn');
  });

  it('follows a change another context wrote', async () => {
    await initSettingsStore();
    followLogLevelSetting();

    await memory.save('user', { 'data.logLevel': 'error' });

    expect(logger.getLevel()).toBe('error');
  });

  it('stops following once its answer is called', async () => {
    await initSettingsStore();
    const stop = followLogLevelSetting();

    stop();
    storeSet('data.logLevel', 'debug');

    expect(logger.getLevel()).toBe('info');
  });
});

describe('a page that mounts SettingsProvider', () => {
  it('follows the stored level while it is mounted, and no longer after', async () => {
    memory.state.set('user', { 'data.logLevel': 'debug' });

    const page = render(
      <SettingsProvider>
        <span />
      </SettingsProvider>,
    );

    await waitFor(() => expect(logger.getLevel()).toBe('debug'));

    storeSet('data.logLevel', 'warn');
    expect(logger.getLevel()).toBe('warn');

    page.unmount();
    storeSet('data.logLevel', 'error');
    expect(logger.getLevel()).toBe('warn');
  });
});

describe("the worker's bootstrap", () => {
  it('takes the stored level and follows a change', async () => {
    memory.state.set('user', { 'data.logLevel': 'warn' });

    await bootstrapSettings();

    expect(logger.getLevel()).toBe('warn');

    storeSet('data.logLevel', 'debug');
    expect(logger.getLevel()).toBe('debug');
  });
});
