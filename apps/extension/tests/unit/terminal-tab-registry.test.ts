/**
 * Terminal tab registry — tab lifecycle in the workbench terminal's
 * module-level owner: creation/activation ordering, IDE-style
 * lowest-free title numbering, neighbor activation on close, pty
 * disposal, and per-tab exit tracking. The module is a singleton by
 * design, so each test re-imports it fresh via vi.resetModules().
 */

import type { TerminalSession, TerminalSpawnOptions } from '@openheaders/core/capabilities';
import type { HostStorage, StorageKey } from '@openheaders/core/storage';
import type { getWorkbenchTerminalTabs as GetTabs } from '@openheaders/ui/workbench/components/panels/terminal/terminal-instance';
import type { getWorkbenchTerminalPanes as GetPanes } from '@openheaders/ui/workbench/components/panels/terminal/terminal-panes';
import { findLeaf } from '@openheaders/ui/workbench/editor-groups';
import { beforeEach, describe, expect, it, vi } from 'vitest';

/** Map-backed HostStorage — enough surface for the tab registry's
 *  identity persistence (get/set by key; the rest inert). */
function makeFakeStorage(data: Map<string, unknown>): HostStorage {
  return {
    get: async <T>(spec: StorageKey<T>) => data.get(spec.key) as T | undefined,
    getMany: async <M extends Record<string, StorageKey<unknown>>>(specs: M) => {
      const out: Record<string, unknown> = {};
      for (const [name, spec] of Object.entries(specs)) out[name] = data.get(spec.key);
      return out as { [K in keyof M]: M[K] extends StorageKey<infer V> ? V | undefined : never };
    },
    set: async <T>(spec: StorageKey<T>, value: T) => {
      data.set(spec.key, value);
    },
    setMany: async (writes) => {
      for (const [spec, value] of writes) data.set(spec.key, value);
    },
    remove: async (specs) => {
      for (const spec of Array.isArray(specs) ? specs : [specs]) data.delete(spec.key);
    },
    getValidated: async () => null,
    getValidatedArray: async () => [],
    subscribe: () => () => {},
  };
}

interface FakeSession extends TerminalSession {
  exitListeners: Array<(exitCode: number) => void>;
  disposed: boolean;
  childrenRunning: boolean;
}

function makeFakeSession(id: string): FakeSession {
  const session: FakeSession = {
    id,
    exitListeners: [],
    disposed: false,
    childrenRunning: false,
    write: vi.fn(),
    resize: vi.fn(),
    onData: () => () => {},
    onExit(listener) {
      session.exitListeners.push(listener);
      return () => {};
    },
    hasChildren: async () => session.childrenRunning,
    dispose() {
      session.disposed = true;
    },
  };
  return session;
}

/** jsdom lacks matchMedia, which xterm's renderer needs on open. */
function stubMatchMedia(): void {
  if (typeof window.matchMedia === 'function') return;
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      onchange: null,
      dispatchEvent: () => false,
    }),
  });
}

/** Press Ctrl with a letter in a terminal, as a keyboard off a Mac reports it. */
function pressCtrl(textarea: HTMLTextAreaElement, letter: string): void {
  textarea.focus();
  textarea.dispatchEvent(
    new KeyboardEvent('keydown', {
      key: letter,
      code: `Key${letter.toUpperCase()}`,
      keyCode: letter.toUpperCase().charCodeAt(0),
      ctrlKey: true,
      bubbles: true,
      cancelable: true,
    }),
  );
}

describe('terminal tab registry', () => {
  let getTabs: typeof GetTabs;
  let getPanes: typeof GetPanes;
  let spawned: FakeSession[];
  let spawnOptions: TerminalSpawnOptions[];
  let unregister: () => void;
  let storageData: Map<string, unknown>;
  let storage: typeof import('@openheaders/core/storage');
  let settings: typeof import('@openheaders/ui/workbench/settings');

  beforeEach(async () => {
    vi.resetModules();
    const capabilities = await import('@openheaders/core/capabilities');
    // resetModules gives the registry a fresh core/storage instance
    // with no adapter — install the map-backed fake so hydration and
    // identity persistence run for real.
    storage = await import('@openheaders/core/storage');
    storageData = new Map();
    storage.setHostStorage(makeFakeStorage(storageData));
    // Same module instance as terminal-instance's spawn-time profile
    // resolution — uninitialized, registered defaults answer reads.
    settings = await import('@openheaders/ui/workbench/settings');
    spawned = [];
    spawnOptions = [];
    let sessionSeq = 1;
    capabilities.registerCapability('terminal', () => ({
      spawn: async (options) => {
        spawnOptions.push(options);
        const session = makeFakeSession(`pty-${sessionSeq++}`);
        spawned.push(session);
        return session;
      },
    }));
    unregister = () => capabilities.unregisterCapability('terminal');
    const mod = await import('@openheaders/ui/workbench/components/panels/terminal/terminal-instance');
    getTabs = mod.getWorkbenchTerminalTabs;
    // The pane store binds to the registry it imports — the same fresh instance.
    const panes = await import('@openheaders/ui/workbench/components/panels/terminal/terminal-panes');
    getPanes = panes.getWorkbenchTerminalPanes;
  });

  it('returns null without the terminal capability', () => {
    unregister();
    expect(getTabs()).toBeNull();
  });

  it('creates tabs active-last with sequential title indices and notifies', () => {
    const tabs = getTabs();
    if (!tabs) throw new Error('registry unavailable');
    const listener = vi.fn();
    tabs.onTabsChange(listener);
    const first = tabs.createTab();
    const second = tabs.createTab();
    expect(tabs.list().map((tab) => tab.titleIndex)).toEqual([1, 2]);
    expect(tabs.activeId()).toBe(second);
    expect(listener).toHaveBeenCalledTimes(2);
    tabs.activateTab(first);
    expect(tabs.activeId()).toBe(first);
    expect(listener).toHaveBeenCalledTimes(3);
  });

  it('finds the tab that holds a session, and the pane that owns it follows a registry-side activation', async () => {
    const tabs = getTabs();
    if (!tabs) throw new Error('registry unavailable');
    const panes = getPanes();
    if (!panes) throw new Error('panes unavailable');
    const first = tabs.createTab();
    const second = tabs.createTab();
    const firstTab = tabs.getTab(first);
    if (!firstTab) throw new Error('tab handle missing');
    await firstTab.ensureSession();
    expect(tabs.tabForSession('pty-1')).toEqual({ id: first, titleIndex: 1, title: undefined });
    expect(tabs.tabForSession('pty-9')).toBeNull();

    // The second tab moves to a pane of its own, which takes the focus.
    const firstLeafId = panes.focusedLeafId();
    panes.splitAndMove(firstLeafId, second, 'right');
    expect(panes.focusedLeafId()).not.toBe(firstLeafId);
    expect(tabs.activeId()).toBe(second);

    // Fronting the session's tab from outside the terminal: the registry alone is told.
    tabs.activateTab(first);
    expect(panes.focusedLeafId()).toBe(firstLeafId);
    expect(findLeaf(panes.root(), firstLeafId)?.activeTabId).toBe(first);
  });

  it('ignores activation of unknown ids', () => {
    const tabs = getTabs();
    if (!tabs) throw new Error('registry unavailable');
    const first = tabs.createTab();
    tabs.activateTab('tab-missing');
    expect(tabs.activeId()).toBe(first);
  });

  it('reuses the lowest free title index after a close', () => {
    const tabs = getTabs();
    if (!tabs) throw new Error('registry unavailable');
    tabs.createTab();
    const second = tabs.createTab();
    tabs.createTab();
    tabs.closeTab(second);
    tabs.createTab();
    expect(tabs.list().map((tab) => tab.titleIndex)).toEqual([1, 3, 2]);
  });

  it('activates the following neighbor when the active tab closes, previous when it was last', () => {
    const tabs = getTabs();
    if (!tabs) throw new Error('registry unavailable');
    const first = tabs.createTab();
    const second = tabs.createTab();
    const third = tabs.createTab();
    tabs.activateTab(second);
    tabs.closeTab(second);
    expect(tabs.activeId()).toBe(third);
    tabs.closeTab(third);
    expect(tabs.activeId()).toBe(first);
  });

  it('keeps the active tab when a background tab closes', () => {
    const tabs = getTabs();
    if (!tabs) throw new Error('registry unavailable');
    const first = tabs.createTab();
    const second = tabs.createTab();
    tabs.activateTab(first);
    tabs.closeTab(second);
    expect(tabs.activeId()).toBe(first);
  });

  it('disposes the pty session on close and empties out after the last tab', async () => {
    const tabs = getTabs();
    if (!tabs) throw new Error('registry unavailable');
    const id = tabs.createTab();
    const tab = tabs.getTab(id);
    if (!tab) throw new Error('tab handle missing');
    await tab.ensureSession();
    expect(spawned).toHaveLength(1);
    tabs.closeTab(id);
    expect(spawned[0].disposed).toBe(true);
    expect(tabs.list()).toEqual([]);
    expect(tabs.activeId()).toBeNull();
  });

  it('tracks exit per tab', async () => {
    const tabs = getTabs();
    if (!tabs) throw new Error('registry unavailable');
    const first = tabs.createTab();
    const second = tabs.createTab();
    const firstTab = tabs.getTab(first);
    const secondTab = tabs.getTab(second);
    if (!firstTab || !secondTab) throw new Error('tab handle missing');
    await firstTab.ensureSession();
    await secondTab.ensureSession();
    const exitListener = vi.fn();
    firstTab.onExitChange(exitListener);
    for (const listener of spawned[0].exitListeners) listener(0);
    expect(firstTab.isExited()).toBe(true);
    expect(secondTab.isExited()).toBe(false);
    expect(exitListener).toHaveBeenCalledTimes(1);
  });

  it('types the run command into a command tab on first spawn only', async () => {
    const tabs = getTabs();
    if (!tabs) throw new Error('registry unavailable');
    const id = tabs.createTab({ runCommand: 'oh tui', title: 'oh tui' });
    expect(tabs.list()[0]).toEqual({ id, titleIndex: 0, title: 'oh tui' });
    const tab = tabs.getTab(id);
    if (!tab) throw new Error('tab handle missing');
    await tab.ensureSession();
    expect(spawned[0].write).toHaveBeenCalledWith('oh tui\r');
    for (const listener of spawned[0].exitListeners) listener(0);
    await tab.ensureSession();
    expect(spawned[1].write).not.toHaveBeenCalled();
  });

  it('excludes titled tabs from Local numbering', () => {
    const tabs = getTabs();
    if (!tabs) throw new Error('registry unavailable');
    tabs.createTab();
    tabs.createTab({ runCommand: 'oh tui', title: 'oh tui' });
    tabs.createTab();
    expect(tabs.list().map((tab) => tab.titleIndex)).toEqual([1, 0, 2]);
  });

  it('reports a running process only while the session has live children', async () => {
    const tabs = getTabs();
    if (!tabs) throw new Error('registry unavailable');
    const id = tabs.createTab();
    const tab = tabs.getTab(id);
    if (!tab) throw new Error('tab handle missing');
    await expect(tab.hasRunningProcess()).resolves.toBe(false);
    await tab.ensureSession();
    await expect(tab.hasRunningProcess()).resolves.toBe(false);
    spawned[0].childrenRunning = true;
    await expect(tab.hasRunningProcess()).resolves.toBe(true);
    for (const listener of spawned[0].exitListeners) listener(0);
    await expect(tab.hasRunningProcess()).resolves.toBe(false);
  });

  it('still notifies and converges when a disposer throws on close', async () => {
    const tabs = getTabs();
    if (!tabs) throw new Error('registry unavailable');
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const first = tabs.createTab();
      const second = tabs.createTab();
      const tab = tabs.getTab(second);
      if (!tab) throw new Error('tab handle missing');
      await tab.ensureSession();
      spawned[0].dispose = () => {
        throw new Error('kill failed');
      };
      const listener = vi.fn();
      tabs.onTabsChange(listener);
      tabs.closeTab(second);
      expect(listener).toHaveBeenCalledTimes(1);
      expect(tabs.list().map((info) => info.id)).toEqual([first]);
      expect(tabs.activeId()).toBe(first);
      expect(consoleError).toHaveBeenCalled();
    } finally {
      consoleError.mockRestore();
    }
  });

  it('notifies on close after the terminal was opened in a container', async () => {
    // Stubbed so the close path runs against a real, opened terminal
    // (the S13 freeze regression lived in exactly this path).
    stubMatchMedia();
    const tabs = getTabs();
    if (!tabs) throw new Error('registry unavailable');
    const first = tabs.createTab();
    const second = tabs.createTab();
    const container = document.createElement('div');
    document.body.appendChild(container);
    const tab = tabs.getTab(second);
    if (!tab) throw new Error('tab handle missing');
    tab.term.open(container);
    await tab.ensureSession();
    const listener = vi.fn();
    tabs.onTabsChange(listener);
    tabs.closeTab(second);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(tabs.activeId()).toBe(first);
  });

  it('gives the shell its presses, and the page’s keymap the chord of an action that answers in the terminal', async () => {
    stubMatchMedia();
    // The same fresh instance the terminal asks.
    const { registerKeymapBindings } = await import('@openheaders/ui/shared/keyboard');
    const newTerminalTab = vi.fn();
    const closeTab = vi.fn();
    const takeBack = registerKeymapBindings(() => [
      { chord: () => 'mod+t', alwaysAnswers: true, run: newTerminalTab },
      { chord: () => 'mod+w', run: closeTab },
    ]);
    const tabs = getTabs();
    if (!tabs) throw new Error('registry unavailable');
    const tab = tabs.getTab(tabs.createTab());
    if (!tab) throw new Error('tab handle missing');
    const container = document.createElement('div');
    document.body.appendChild(container);
    tab.term.open(container);
    await tab.ensureSession();
    const textarea = tab.term.textarea;
    if (!textarea) throw new Error('the terminal drew no textarea');
    const shell = spawned[0]!;

    pressCtrl(textarea, 'w');
    expect(shell.write).toHaveBeenCalledWith('\x17');
    expect(closeTab).not.toHaveBeenCalled();

    pressCtrl(textarea, 't');
    expect(newTerminalTab).toHaveBeenCalledTimes(1);
    expect(shell.write).not.toHaveBeenCalledWith('\x14');
    takeBack();
  });

  it('restores persisted tab identities and retypes a titled tab command on first spawn', async () => {
    await storage.hostStorage.set(storage.UI.terminalTabs, {
      tabs: [{ titleIndex: 1 }, { titleIndex: 0, title: 'oh tui', runCommand: 'oh tui' }, { titleIndex: 2 }],
      activeIndex: 2,
    });
    const tabs = getTabs();
    if (!tabs) throw new Error('registry unavailable');
    await tabs.whenReady();
    expect(tabs.list().map((info) => info.titleIndex)).toEqual([1, 0, 2]);
    expect(tabs.list()[1].title).toBe('oh tui');
    expect(tabs.activeId()).toBe(tabs.list()[2].id);
    const tui = tabs.getTab(tabs.list()[1].id);
    if (!tui) throw new Error('tab handle missing');
    await tui.ensureSession();
    expect(spawned[0].write).toHaveBeenCalledWith('oh tui\r');
  });

  it('starts empty when nothing was persisted', async () => {
    const tabs = getTabs();
    if (!tabs) throw new Error('registry unavailable');
    await tabs.whenReady();
    expect(tabs.list()).toEqual([]);
  });

  it('persists tab identities on create, close, and activation', async () => {
    const tabs = getTabs();
    if (!tabs) throw new Error('registry unavailable');
    await tabs.whenReady();
    const first = tabs.createTab();
    tabs.createTab({ runCommand: 'oh tui', title: 'oh tui' });
    let stored = storageData.get(storage.UI.terminalTabs.key) as {
      tabs: Array<Record<string, unknown>>;
      activeIndex: number;
    };
    expect(stored.tabs).toEqual([{ titleIndex: 1 }, { titleIndex: 0, title: 'oh tui', runCommand: 'oh tui' }]);
    expect(stored.activeIndex).toBe(1);
    tabs.activateTab(first);
    stored = storageData.get(storage.UI.terminalTabs.key) as typeof stored;
    expect(stored.activeIndex).toBe(0);
    tabs.closeTab(first);
    stored = storageData.get(storage.UI.terminalTabs.key) as typeof stored;
    expect(stored.tabs).toEqual([{ titleIndex: 0, title: 'oh tui', runCommand: 'oh tui' }]);
    expect(stored.activeIndex).toBe(0);
  });

  it('records closed tabs most-recent-first and reopens them as fresh tabs', async () => {
    const tabs = getTabs();
    if (!tabs) throw new Error('registry unavailable');
    await tabs.whenReady();
    const first = tabs.createTab();
    const tui = tabs.createTab({ runCommand: 'oh tui', title: 'oh tui' });
    tabs.closeTab(first);
    tabs.closeTab(tui);
    expect(tabs.recentlyClosed()).toEqual([
      { titleIndex: 0, title: 'oh tui', runCommand: 'oh tui' },
      { titleIndex: 1 },
    ]);
    tabs.reopenClosed(0);
    expect(tabs.recentlyClosed()).toEqual([{ titleIndex: 1 }]);
    expect(tabs.list()).toEqual([{ id: tabs.list()[0].id, titleIndex: 0, title: 'oh tui' }]);
    const reopened = tabs.getTab(tabs.list()[0].id);
    if (!reopened) throw new Error('tab handle missing');
    await reopened.ensureSession();
    expect(spawned[0].write).toHaveBeenCalledWith('oh tui\r');
    tabs.reopenClosed(0);
    expect(tabs.recentlyClosed()).toEqual([]);
    expect(tabs.list().map((info) => info.titleIndex)).toEqual([0, 1]);
  });

  it('renames a tab, persists the explicit title, and ignores blank or unchanged names', async () => {
    const tabs = getTabs();
    if (!tabs) throw new Error('registry unavailable');
    await tabs.whenReady();
    const first = tabs.createTab();
    tabs.renameTab(first, '  build watch  ');
    expect(tabs.list()).toEqual([{ id: first, titleIndex: 1, title: 'build watch' }]);
    const stored = storageData.get(storage.UI.terminalTabs.key) as { tabs: Array<Record<string, unknown>> };
    expect(stored.tabs).toEqual([{ titleIndex: 1, title: 'build watch' }]);
    const listener = vi.fn();
    tabs.onTabsChange(listener);
    tabs.renameTab(first, '   ');
    tabs.renameTab('tab-missing', 'other');
    tabs.renameTab(first, 'build watch');
    expect(listener).not.toHaveBeenCalled();
    tabs.closeTab(first);
    expect(tabs.recentlyClosed()).toEqual([{ titleIndex: 1, title: 'build watch' }]);
  });

  it('clears the recently-closed ring when the window hides to tray', async () => {
    const bridge = await import('@openheaders/core/bridge');
    const broadcastHandlers = new Map<string, (payload: unknown) => void>();
    bridge.setHostBridge({
      call: async () => {
        throw new Error('unused');
      },
      broadcast: () => {},
      subscribe: (type, handler) => {
        broadcastHandlers.set(type, handler as (payload: unknown) => void);
        return () => {};
      },
      presence: () => () => {},
    });
    const tabs = getTabs();
    if (!tabs) throw new Error('registry unavailable');
    await tabs.whenReady();
    const listener = vi.fn();
    tabs.onTabsChange(listener);
    const first = tabs.createTab();
    tabs.createTab();
    tabs.closeTab(first);
    expect(tabs.recentlyClosed()).toEqual([{ titleIndex: 1 }]);
    listener.mockClear();
    broadcastHandlers.get('windowHiddenToTray')?.({});
    expect(tabs.recentlyClosed()).toEqual([]);
    expect(listener).toHaveBeenCalledTimes(1);
    broadcastHandlers.get('windowHiddenToTray')?.({});
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('spawns with a pinned profile resolved at spawn time, host defaults once deleted', async () => {
    settings.setSettingValue('terminal.profiles', {
      profiles: [{ id: 'p1', name: 'fish', shell: '/usr/local/bin/fish', args: ['-l'], cwd: '/Users/dev/openheaders' }],
      defaultProfileId: null,
    });
    const tabs = getTabs();
    if (!tabs) throw new Error('registry unavailable');
    const id = tabs.createTab({ profileId: 'p1', title: 'fish' });
    const tab = tabs.getTab(id);
    if (!tab) throw new Error('tab handle missing');
    await tab.ensureSession();
    expect(spawnOptions[0].profile).toEqual({
      shell: '/usr/local/bin/fish',
      args: ['-l'],
      cwd: '/Users/dev/openheaders',
    });
    // Deleting the profile falls the tab through to the host's own
    // shell resolution on its next spawn — no stale copy on the tab.
    settings.setSettingValue('terminal.profiles', { profiles: [], defaultProfileId: null });
    for (const listener of spawned[0].exitListeners) listener(0);
    await tab.ensureSession();
    expect(spawnOptions[1].profile).toBeUndefined();
  });

  it('runs a line once: typed into the first shell, started in the line’s own folder', async () => {
    const tabs = getTabs();
    if (!tabs) throw new Error('registry unavailable');
    const id = tabs.createTab({
      title: 'oh spec lint',
      runOnce: { command: 'oh spec lint specs/notes/index.yaml', cwd: '/Users/dev/workspace' },
    });
    expect(tabs.list()[0]).toEqual({ id, titleIndex: 0, title: 'oh spec lint' });
    const tab = tabs.getTab(id);
    if (!tab) throw new Error('tab handle missing');
    await tab.ensureSession();
    expect(spawnOptions[0].cwd).toBe('/Users/dev/workspace');
    expect(spawned[0].write).toHaveBeenCalledTimes(1);
    expect(spawned[0].write).toHaveBeenCalledWith('oh spec lint specs/notes/index.yaml\r');

    // The shell after an exit is a plain one, where the settings start it.
    for (const listener of spawned[0].exitListeners) listener(0);
    await tab.ensureSession();
    expect(spawned[1].write).not.toHaveBeenCalled();
    expect(spawnOptions[1].cwd).toBeUndefined();
  });

  it('starts a line run once in its own folder over a profile’s folder and the Start Directory setting', async () => {
    settings.setSettingValue('terminal.profiles', {
      profiles: [{ id: 'p1', name: 'fish', shell: '/usr/local/bin/fish', args: ['-l'], cwd: '/Users/dev/openheaders' }],
      defaultProfileId: 'p1',
    });
    settings.setSettingValue('terminal.startDirectory', '/Users/dev/start');
    const tabs = getTabs();
    if (!tabs) throw new Error('registry unavailable');
    const id = tabs.createTab({
      title: 'oh spec lint',
      runOnce: { command: 'oh spec lint a.yaml', cwd: '/Users/dev/workspace' },
    });
    const tab = tabs.getTab(id);
    if (!tab) throw new Error('tab handle missing');
    await tab.ensureSession();
    expect(spawnOptions[0].profile).toEqual({ shell: '/usr/local/bin/fish', args: ['-l'] });
    expect(spawnOptions[0].cwd).toBe('/Users/dev/workspace');

    // The shell after an exit starts where the profile says again.
    for (const listener of spawned[0].exitListeners) listener(0);
    await tab.ensureSession();
    expect(spawnOptions[1].profile).toEqual({
      shell: '/usr/local/bin/fish',
      args: ['-l'],
      cwd: '/Users/dev/openheaders',
    });
    expect(spawnOptions[1].cwd).toBe('/Users/dev/start');
  });

  it('keeps neither the line nor its folder with the tab: a restored or reopened tab is a plain shell under its title', async () => {
    const tabs = getTabs();
    if (!tabs) throw new Error('registry unavailable');
    await tabs.whenReady();
    const id = tabs.createTab({
      title: 'oh spec lint',
      runOnce: { command: 'oh spec lint a.yaml', cwd: '/Users/dev/workspace' },
    });
    const stored = storageData.get(storage.UI.terminalTabs.key) as { tabs: Array<Record<string, unknown>> };
    expect(stored.tabs).toEqual([{ titleIndex: 0, title: 'oh spec lint' }]);

    tabs.closeTab(id);
    expect(tabs.recentlyClosed()).toEqual([{ titleIndex: 0, title: 'oh spec lint' }]);
    tabs.reopenClosed(0);
    const reopened = tabs.getTab(tabs.list()[0].id);
    if (!reopened) throw new Error('tab handle missing');
    await reopened.ensureSession();
    expect(spawned[0].write).not.toHaveBeenCalled();
    expect(spawnOptions[0].cwd).toBeUndefined();
  });

  it('resolves the default profile for plain tabs at spawn time', async () => {
    settings.setSettingValue('terminal.profiles', {
      profiles: [{ id: 'p1', name: 'zsh login', shell: '/bin/zsh', args: [] }],
      defaultProfileId: 'p1',
    });
    const tabs = getTabs();
    if (!tabs) throw new Error('registry unavailable');
    const id = tabs.createTab();
    const tab = tabs.getTab(id);
    if (!tab) throw new Error('tab handle missing');
    await tab.ensureSession();
    expect(spawnOptions[0].profile).toEqual({ shell: '/bin/zsh', args: [] });
    // Re-pointing the default re-targets the same tab's next spawn.
    settings.setSettingValue('terminal.profiles', {
      profiles: [{ id: 'p1', name: 'zsh login', shell: '/bin/zsh', args: [] }],
      defaultProfileId: null,
    });
    for (const listener of spawned[0].exitListeners) listener(0);
    await tab.ensureSession();
    expect(spawnOptions[1].profile).toBeUndefined();
  });

  it('persists profileId with the tab identity, through the closed ring, and across restore', async () => {
    settings.setSettingValue('terminal.profiles', {
      profiles: [{ id: 'p1', name: 'fish', shell: '/usr/local/bin/fish', args: [] }],
      defaultProfileId: null,
    });
    const tabs = getTabs();
    if (!tabs) throw new Error('registry unavailable');
    await tabs.whenReady();
    const id = tabs.createTab({ profileId: 'p1', title: 'fish' });
    let stored = storageData.get(storage.UI.terminalTabs.key) as { tabs: Array<Record<string, unknown>> };
    expect(stored.tabs).toEqual([{ titleIndex: 0, title: 'fish', profileId: 'p1' }]);
    tabs.closeTab(id);
    expect(tabs.recentlyClosed()).toEqual([{ titleIndex: 0, title: 'fish', profileId: 'p1' }]);
    tabs.reopenClosed(0);
    stored = storageData.get(storage.UI.terminalTabs.key) as typeof stored;
    expect(stored.tabs).toEqual([{ titleIndex: 0, title: 'fish', profileId: 'p1' }]);
    const reopened = tabs.getTab(tabs.list()[0].id);
    if (!reopened) throw new Error('tab handle missing');
    await reopened.ensureSession();
    expect(spawnOptions[0].profile).toEqual({ shell: '/usr/local/bin/fish', args: [] });
  });

  it('hydrates persisted profileId and spawns with it', async () => {
    settings.setSettingValue('terminal.profiles', {
      profiles: [{ id: 'p1', name: 'fish', shell: '/usr/local/bin/fish', args: [] }],
      defaultProfileId: null,
    });
    await storage.hostStorage.set(storage.UI.terminalTabs, {
      tabs: [{ titleIndex: 0, title: 'fish', profileId: 'p1' }],
      activeIndex: 0,
    });
    const tabs = getTabs();
    if (!tabs) throw new Error('registry unavailable');
    await tabs.whenReady();
    const tab = tabs.getTab(tabs.list()[0].id);
    if (!tab) throw new Error('tab handle missing');
    await tab.ensureSession();
    expect(spawnOptions[0].profile).toEqual({ shell: '/usr/local/bin/fish', args: [] });
  });

  it('applies the theme to existing and future tabs', () => {
    const tabs = getTabs();
    if (!tabs) throw new Error('registry unavailable');
    const first = tabs.createTab();
    tabs.setTheme({ background: '#101010' });
    const second = tabs.createTab();
    expect(tabs.getTab(first)?.term.options.theme?.background).toBe('#101010');
    expect(tabs.getTab(second)?.term.options.theme?.background).toBe('#101010');
  });
});
