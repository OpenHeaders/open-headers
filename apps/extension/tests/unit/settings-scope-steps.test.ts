/**
 * The settings store's one-time steps (`settings/migrations`). A stored
 * scope goes through the steps it has not been through before a value
 * of it is read, once: the version rides in the dict. The first step
 * drops every stored code editor font size, so the new default (12)
 * reaches a person whose dict held the old one — chosen or not — and a
 * size set after it stays.
 */

import {
  latestScopeVersion,
  migrateScopeDict,
  SCOPE_VERSION_KEY,
  stampScopeVersion,
} from '@openheaders/ui/workbench/settings/migrations/migrate';
import { __resetRegistryForTests, getDef, registerSetting } from '@openheaders/ui/workbench/settings/registry';
import '@openheaders/ui/workbench/settings/schema';
import type { DictStorage, SettingScope } from '@openheaders/ui/workbench/settings/storage/adapter';
import {
  __resetStoreForTests,
  configureSettingsStorage,
  initSettingsStore,
  isModified,
  get as storeGet,
  set as storeSet,
} from '@openheaders/ui/workbench/settings/store';
import * as v from 'valibot';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

declare module '@openheaders/ui/workbench/settings/types' {
  interface SettingsMap {
    'stepstest.other': boolean;
  }
}

class MemoryStorage implements DictStorage {
  state = new Map<SettingScope, Record<string, unknown>>();
  saves = 0;
  refusesSave = false;
  listeners = new Map<SettingScope, (values: Record<string, unknown>) => void>();

  async load(scope: SettingScope): Promise<Record<string, unknown>> {
    return { ...(this.state.get(scope) ?? {}) };
  }

  async save(scope: SettingScope, values: Record<string, unknown>): Promise<void> {
    if (this.refusesSave) throw new Error('storage refused the save');
    this.saves++;
    this.state.set(scope, { ...values });
  }

  subscribe(scope: SettingScope, fn: (values: Record<string, unknown>) => void): () => void {
    this.listeners.set(scope, fn);
    return () => {
      this.listeners.delete(scope);
    };
  }

  /** A dict another context wrote. */
  push(scope: SettingScope, values: Record<string, unknown>): void {
    this.listeners.get(scope)?.({ ...values });
  }
}

describe('settings scope steps — the code editor font size, as registered', () => {
  it('defaults to 12', () => {
    expect(getDef('editor.fontSize')?.default).toBe(12);
  });
});

describe('settings scope steps — a stored dict through its steps', () => {
  it('drops the stored code editor font size, keeps every other key and takes the version', () => {
    const stored = { 'editor.fontSize': 16, 'appearance.theme': 'dark', 'not.registered': 1 };
    const { dict, changed } = migrateScopeDict('user', stored);
    expect(changed).toBe(true);
    expect(dict).toEqual({ 'appearance.theme': 'dark', 'not.registered': 1, [SCOPE_VERSION_KEY]: 1 });
    expect(stored).toEqual({ 'editor.fontSize': 16, 'appearance.theme': 'dark', 'not.registered': 1 });
  });

  it('leaves a dict already at the version alone, a size set since among it', () => {
    const stored = { 'editor.fontSize': 16, [SCOPE_VERSION_KEY]: 1 };
    const { dict, changed } = migrateScopeDict('user', stored);
    expect(changed).toBe(false);
    expect(dict).toBe(stored);
  });

  it('a scope with no step has no version and is never changed or marked', () => {
    const stored = { 'workspace.key': true };
    expect(latestScopeVersion('workspace-taste')).toBe(0);
    expect(migrateScopeDict('workspace-taste', stored)).toEqual({ dict: stored, changed: false });
    expect(stampScopeVersion('workspace-taste', stored)).toBe(stored);
  });
});

describe('settings scope steps — in the store', () => {
  let storage: MemoryStorage;

  beforeEach(() => {
    vi.useFakeTimers();
    __resetStoreForTests();
    __resetRegistryForTests();
    storage = new MemoryStorage();
    configureSettingsStorage(storage);
    registerSetting({
      key: 'editor.fontSize',
      type: 'number',
      default: 12,
      schema: v.pipe(v.number(), v.integer(), v.minValue(8), v.maxValue(32)),
      label: 'Font size',
      description: '',
      category: 'stepstest',
      scope: 'user',
    });
    registerSetting({
      key: 'stepstest.other',
      type: 'boolean',
      default: true,
      schema: v.boolean(),
      label: 'Other',
      description: '',
      category: 'stepstest',
      scope: 'user',
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('a stored size reads as the default after the load, and the dict is saved once without it', async () => {
    storage.state.set('user', { 'editor.fontSize': 16, 'stepstest.other': false });
    await initSettingsStore();

    expect(storeGet('editor.fontSize')).toBe(12);
    expect(isModified('editor.fontSize')).toBe(false);
    expect(storeGet('stepstest.other')).toBe(false);
    expect(storage.saves).toBe(1);
    expect(storage.state.get('user')).toEqual({ 'stepstest.other': false, [SCOPE_VERSION_KEY]: 1 });
  });

  it('a size set after the step stays at the next load, and nothing is saved', async () => {
    storage.state.set('user', { 'editor.fontSize': 16, 'stepstest.other': false, [SCOPE_VERSION_KEY]: 1 });
    await initSettingsStore();

    expect(storeGet('editor.fontSize')).toBe(16);
    expect(storage.saves).toBe(0);
  });

  it('a save carries the version beside every value', async () => {
    storage.state.set('user', { 'editor.fontSize': 16, 'stepstest.other': false });
    await initSettingsStore();

    storeSet('editor.fontSize', 14);
    await vi.advanceTimersByTimeAsync(200);
    expect(storage.state.get('user')).toEqual({
      'editor.fontSize': 14,
      'stepstest.other': false,
      [SCOPE_VERSION_KEY]: 1,
    });
  });

  it('a dict from before the step that another context writes brings no stored size back', async () => {
    await initSettingsStore();

    storage.push('user', { 'editor.fontSize': 16, 'stepstest.other': false });
    expect(storeGet('editor.fontSize')).toBe(12);
    expect(storeGet('stepstest.other')).toBe(false);

    storage.push('user', { 'editor.fontSize': 16, [SCOPE_VERSION_KEY]: 1 });
    expect(storeGet('editor.fontSize')).toBe(16);
  });

  it('an empty stored dict is not written at the load', async () => {
    await initSettingsStore();

    expect(storeGet('editor.fontSize')).toBe(12);
    expect(storage.saves).toBe(0);
    expect(storage.state.get('user')).toBeUndefined();
  });

  it('a storage that refuses the save still loads, the step applied to what is read', async () => {
    storage.state.set('user', { 'editor.fontSize': 16, 'stepstest.other': false });
    storage.refusesSave = true;
    await initSettingsStore();

    expect(storeGet('editor.fontSize')).toBe(12);
    expect(storeGet('stepstest.other')).toBe(false);
    expect(storage.state.get('user')).toEqual({ 'editor.fontSize': 16, 'stepstest.other': false });
  });
});
