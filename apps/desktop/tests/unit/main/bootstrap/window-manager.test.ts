import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const fake = await vi.hoisted(async () => {
  const { EventEmitter } = await import('node:events');
  const state = {
    launchHidden: false,
    quitting: false,
    nextSurfaceId: 1,
    /** Every window handed to the guards, with the navigation rule it stated. */
    guards: [] as { win: unknown; rule: unknown }[],
  };

  class FakeWebContents extends EventEmitter {
    /** Whether a hidden page rests: Electron's default. */
    throttled = true;
    constructor(readonly id: number) {
      super();
    }
    setBackgroundThrottling(allowed: boolean): void {
      this.throttled = allowed;
    }
  }

  class FakeWindow extends EventEmitter {
    static all: FakeWindow[] = [];
    static focused: FakeWindow | null = null;
    /** Every window shown, in the order it was. */
    static shown: FakeWindow[] = [];
    static getAllWindows(): FakeWindow[] {
      return FakeWindow.all;
    }
    static getFocusedWindow(): FakeWindow | null {
      return FakeWindow.focused;
    }

    readonly webContents = new FakeWebContents(state.nextSurfaceId++);
    visible = false;
    destroyed = false;
    constructor() {
      super();
      FakeWindow.all.push(this);
    }
    show(): void {
      this.visible = true;
      FakeWindow.shown.push(this);
    }
    /** Whether the page was still told to rest when the window was last hidden. */
    hiddenThrottled: boolean | null = null;
    hide(): void {
      this.visible = false;
      this.hiddenThrottled = this.webContents.throttled;
    }
    isVisible(): boolean {
      return this.visible;
    }
    focus(): void {}
    maximize(): void {}
    setFullScreen(): void {}
    restore(): void {}
    isMinimized(): boolean {
      return false;
    }
    isDestroyed(): boolean {
      return this.destroyed;
    }
    /** What the window was told to load, in order. */
    loaded: string[] = [];
    loadURL(url: string): Promise<void> {
      this.loaded.push(`url ${url}`);
      return Promise.resolve();
    }
    loadFile(file: string): Promise<void> {
      this.loaded.push(`file ${file}`);
      return Promise.resolve();
    }
  }

  return { state, FakeWindow };
});

vi.mock('electron', () => ({
  app: { getName: () => 'Open Headers', isPackaged: false },
  BrowserWindow: fake.FakeWindow,
  screen: { getPrimaryDisplay: () => ({ workAreaSize: { width: 1600, height: 1000 } }) },
}));
vi.mock('@/main/bootstrap/launch-flags', () => ({ shouldLaunchHidden: () => fake.state.launchHidden }));
vi.mock('@/main/bootstrap/launch-marker', () => ({ LAUNCH_MARKER: 'launch' }));
vi.mock('@/main/bootstrap/lifecycle', () => ({ isQuitting: () => fake.state.quitting }));
vi.mock('@/main/bootstrap/logger', () => ({
  createLogger: () => ({ error() {}, warn() {}, info() {}, debug() {} }),
}));
vi.mock('@/main/bootstrap/protocol', () => ({ markRendererReadyAndDrain() {}, resetRendererReady() {} }));
vi.mock('@/main/bootstrap/renderer-broadcast', () => ({ sendToRendererWindow: vi.fn() }));
vi.mock('@/main/bootstrap/security', () => ({
  attachWindowSecurity(win: unknown, rule: unknown) {
    fake.state.guards.push({ win, rule });
  },
}));
vi.mock('@/main/bootstrap/session-sentinel', () => ({ releaseSentinelOnSessionEnd: vi.fn() }));
vi.mock('@/main/bootstrap/window-chrome', () => ({
  frameBackgroundColor: () => '#000000',
  titleBarOverlayOptions: () => ({}),
}));
vi.mock('@/main/bootstrap/window-state', () => ({ attachWindowStateTracking() {}, loadWindowState: () => null }));
vi.mock('@/main/bootstrap/window-supervisor', () => ({ attachWindowSupervisor() {} }));
vi.mock('@/main/bootstrap/windows-foreground', () => ({ forceForegroundWindow: vi.fn() }));

const realPlatform = process.platform;

function setPlatform(platform: NodeJS.Platform): void {
  Object.defineProperty(process, 'platform', { value: platform, configurable: true });
}

/** A fresh window manager and what it writes to — all hold module state. */
async function loadWindowManager() {
  vi.resetModules();
  fake.FakeWindow.all = [];
  fake.FakeWindow.focused = null;
  fake.FakeWindow.shown = [];
  fake.state.guards = [];
  const manager = await import('@/main/bootstrap/window-manager');
  const { surfaceViewers } = await import('@/main/lifeline/surface-viewers');
  const { sendToRendererWindow } = await import('@/main/bootstrap/renderer-broadcast');
  const { forceForegroundWindow } = await import('@/main/bootstrap/windows-foreground');
  const { releaseSentinelOnSessionEnd } = await import('@/main/bootstrap/session-sentinel');
  // The stand-ins outlive a module reset, and so do their calls.
  vi.mocked(sendToRendererWindow).mockClear();
  vi.mocked(forceForegroundWindow).mockClear();
  vi.mocked(releaseSentinelOnSessionEnd).mockClear();
  return { manager, surfaceViewers, sendToRendererWindow, forceForegroundWindow, releaseSentinelOnSessionEnd };
}

/** A second window, on screen as it is once its page has painted. */
function openChildWindow(manager: Awaited<ReturnType<typeof loadWindowManager>>['manager']): FakeWindow {
  const child = fakeOf(manager.createChildWindow());
  child.emit('ready-to-show');
  return child;
}

type FakeWindow = InstanceType<typeof fake.FakeWindow>;

/** The window as the fake built it — the manager types it as the real one. */
function fakeOf(win: unknown): FakeWindow {
  if (!(win instanceof fake.FakeWindow)) throw new Error('the window manager did not build the fake window');
  return win;
}

function closeButton(win: FakeWindow): { preventDefault: ReturnType<typeof vi.fn> } {
  const event = { preventDefault: vi.fn() };
  win.emit('close', event);
  return event;
}

describe('window manager — the window as a viewer', () => {
  beforeEach(() => {
    fake.state.launchHidden = false;
    fake.state.quitting = false;
  });

  it('counts a window launched on screen as a viewer', async () => {
    const { manager, surfaceViewers } = await loadWindowManager();

    const win = fakeOf(manager.createMainWindow());

    expect(win.visible).toBe(true);
    expect(surfaceViewers.isViewer(win.webContents.id)).toBe(true);
  });

  it('does not count a window launched hidden until it is first opened', async () => {
    fake.state.launchHidden = true;
    const { manager, surfaceViewers } = await loadWindowManager();

    const win = fakeOf(manager.createMainWindow());
    expect(win.visible).toBe(false);
    expect(surfaceViewers.isViewer(win.webContents.id)).toBe(false);

    manager.showMainWindow();
    expect(win.visible).toBe(true);
    expect(surfaceViewers.isViewer(win.webContents.id)).toBe(true);
  });

  it('stops counting the window when it closes to the tray, and counts it again when reopened', async () => {
    const { manager, surfaceViewers } = await loadWindowManager();
    const win = fakeOf(manager.createMainWindow());

    const event = closeButton(win);
    expect(event.preventDefault).toHaveBeenCalledOnce();
    expect(win.visible).toBe(false);
    expect(surfaceViewers.isViewer(win.webContents.id)).toBe(false);

    manager.showMainWindow();
    expect(surfaceViewers.isViewer(win.webContents.id)).toBe(true);
  });

  it('leaves the window a viewer when the close is the app quitting', async () => {
    const { manager, surfaceViewers } = await loadWindowManager();
    const win = fakeOf(manager.createMainWindow());
    fake.state.quitting = true;

    const event = closeButton(win);

    expect(event.preventDefault).not.toHaveBeenCalled();
    expect(surfaceViewers.isViewer(win.webContents.id)).toBe(true);
  });

  it('lets go of whatever waits on a closed window that is destroyed', async () => {
    const { manager, surfaceViewers } = await loadWindowManager();
    const win = fakeOf(manager.createMainWindow());
    closeButton(win);
    let released = false;
    void surfaceViewers.whenViewer(win.webContents.id).then(() => {
      released = true;
    });

    win.webContents.emit('destroyed');
    await new Promise<void>((resolve) => setTimeout(resolve, 0));

    expect(released).toBe(true);
  });
});

describe('window manager — the session Windows ends', () => {
  beforeEach(() => {
    fake.state.launchHidden = false;
    fake.state.quitting = false;
  });

  it('hands the primary window to the session sentinel, the one window that lives as long as the app', async () => {
    const { manager, releaseSentinelOnSessionEnd } = await loadWindowManager();

    const primary = manager.createMainWindow();
    manager.createChildWindow();

    expect(releaseSentinelOnSessionEnd).toHaveBeenCalledExactlyOnceWith(primary);
  });
});

describe("window manager — the windows off the screen for another program's window", () => {
  beforeEach(() => {
    fake.state.launchHidden = false;
    fake.state.quitting = false;
  });

  afterEach(() => {
    setPlatform(realPlatform);
  });

  it('takes every window on screen off it, and the primary stops counting as a viewer', async () => {
    const { manager, surfaceViewers } = await loadWindowManager();
    const primary = fakeOf(manager.createMainWindow());
    const child = openChildWindow(manager);

    manager.hideOpenWindows();

    expect(primary.visible).toBe(false);
    expect(child.visible).toBe(false);
    expect(surfaceViewers.isViewer(primary.webContents.id)).toBe(false);
  });

  it('keeps the pages drawing while they are off the screen, and lets them rest once back', async () => {
    const { manager } = await loadWindowManager();
    const primary = fakeOf(manager.createMainWindow());
    const child = openChildWindow(manager);

    const showAgain = manager.hideOpenWindows();
    expect([primary.hiddenThrottled, child.hiddenThrottled]).toEqual([false, false]);
    expect([primary.webContents.throttled, child.webContents.throttled]).toEqual([false, false]);

    showAgain();
    expect([primary.webContents.throttled, child.webContents.throttled]).toEqual([true, true]);
  });

  it('leaves a page closed to the tray at rest', async () => {
    const { manager } = await loadWindowManager();
    const primary = fakeOf(manager.createMainWindow());
    closeButton(primary);

    manager.hideOpenWindows()();

    expect(primary.hiddenThrottled).toBe(true);
    expect(primary.webContents.throttled).toBe(true);
  });

  it('tells no renderer the app closed: the person closed nothing', async () => {
    const { manager, sendToRendererWindow } = await loadWindowManager();
    manager.createMainWindow();

    manager.hideOpenWindows()();

    expect(sendToRendererWindow).not.toHaveBeenCalled();
  });

  it('shows again the windows it took, the primary a viewer again', async () => {
    const { manager, surfaceViewers } = await loadWindowManager();
    const primary = fakeOf(manager.createMainWindow());
    const child = openChildWindow(manager);

    manager.hideOpenWindows()();

    expect(primary.visible).toBe(true);
    expect(child.visible).toBe(true);
    expect(surfaceViewers.isViewer(primary.webContents.id)).toBe(true);
  });

  it('shows the window the person was in last, and so in front', async () => {
    const { manager } = await loadWindowManager();
    const primary = fakeOf(manager.createMainWindow());
    const child = openChildWindow(manager);
    fake.FakeWindow.focused = primary;
    const showAgain = manager.hideOpenWindows();
    fake.FakeWindow.shown = [];

    showAgain();

    expect(fake.FakeWindow.shown).toEqual([child, primary]);
  });

  it('leaves a window that was closed to the tray where it is', async () => {
    const { manager, surfaceViewers } = await loadWindowManager();
    const primary = fakeOf(manager.createMainWindow());
    const child = openChildWindow(manager);
    closeButton(primary);

    manager.hideOpenWindows()();

    expect(child.visible).toBe(true);
    expect(primary.visible).toBe(false);
    expect(surfaceViewers.isViewer(primary.webContents.id)).toBe(false);
  });

  it('passes by a window that was destroyed meanwhile', async () => {
    const { manager } = await loadWindowManager();
    const primary = fakeOf(manager.createMainWindow());
    const child = openChildWindow(manager);
    const showAgain = manager.hideOpenWindows();
    child.destroyed = true;

    showAgain();

    expect(primary.visible).toBe(true);
    expect(child.visible).toBe(false);
  });

  it('shows nothing once the app is quitting', async () => {
    const { manager } = await loadWindowManager();
    const primary = fakeOf(manager.createMainWindow());
    const showAgain = manager.hideOpenWindows();
    fake.state.quitting = true;

    showAgain();

    expect(primary.visible).toBe(false);
  });

  it('asks Windows for the foreground when the windows return', async () => {
    setPlatform('win32');
    const { manager, forceForegroundWindow } = await loadWindowManager();
    manager.createMainWindow();
    vi.mocked(forceForegroundWindow).mockClear();

    manager.hideOpenWindows()();

    expect(forceForegroundWindow).toHaveBeenCalledExactlyOnceWith(process.pid);
  });

  it('asks no other system for it', async () => {
    setPlatform('darwin');
    const { manager, forceForegroundWindow } = await loadWindowManager();
    manager.createMainWindow();

    manager.hideOpenWindows()();

    expect(forceForegroundWindow).not.toHaveBeenCalled();
  });
});

describe('window manager — where a workbench window may take itself', () => {
  const realDevUrl = process.env.ELECTRON_RENDERER_URL;

  afterEach(() => {
    if (realDevUrl === undefined) delete process.env.ELECTRON_RENDERER_URL;
    else process.env.ELECTRON_RENDERER_URL = realDevUrl;
  });

  it("holds the main window and a second window of a built app to the bundle's own page, the page each loads", async () => {
    delete process.env.ELECTRON_RENDERER_URL;
    const { manager } = await loadWindowManager();

    const main = fakeOf(manager.createMainWindow());
    const child = fakeOf(manager.createChildWindow());

    expect(fake.state.guards.map((guard) => guard.win)).toEqual([main, child]);
    const [file] = main.loaded.map((entry) => entry.replace(/^file /, ''));
    expect(main.loaded).toEqual([`file ${file}`]);
    expect(child.loaded).toEqual([`file ${file}`]);
    expect(path.basename(file)).toBe('index.html');
    expect(path.basename(path.dirname(file))).toBe('renderer');
    const rule = { kind: 'own-page', page: pathToFileURL(file).href };
    expect(fake.state.guards.map((guard) => guard.rule)).toEqual([rule, rule]);
  });

  it("holds both windows to the dev server's page while one runs", async () => {
    process.env.ELECTRON_RENDERER_URL = 'http://localhost:5173';
    const { manager } = await loadWindowManager();

    const main = fakeOf(manager.createMainWindow());
    const child = fakeOf(manager.createChildWindow());

    expect(main.loaded).toEqual(['url http://localhost:5173']);
    expect(child.loaded).toEqual(['url http://localhost:5173']);
    const rule = { kind: 'own-page', page: 'http://localhost:5173' };
    expect(fake.state.guards.map((guard) => guard.rule)).toEqual([rule, rule]);
  });
});
