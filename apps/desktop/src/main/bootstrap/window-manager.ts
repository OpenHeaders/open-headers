/**
 * Tray-resident primary window. Created once, hidden on close, never
 * destroyed — so subsequent opens are `win.show()` on an already-mounted,
 * already-hydrated window.
 *
 * This module is the only place the window is shown or hidden, so it is
 * also where the window is declared open or closed to the lifeline door
 * (`lifeline/surface-viewers.ts`): closed to the tray, the mounted
 * renderer holds no view channel.
 */

import { join } from 'node:path';
import { app, BrowserWindow, screen } from 'electron';
import { surfaceViewers } from '../lifeline/surface-viewers';
import { shouldLaunchHidden } from './launch-flags';
import { LAUNCH_MARKER } from './launch-marker';
import { isQuitting } from './lifecycle';
import { createLogger } from './logger';
import { ownPageOnly } from './navigation-rule';
import { markRendererReadyAndDrain, resetRendererReady } from './protocol';
import { sendToRendererWindow } from './renderer-broadcast';
import { type RendererPage, rendererPage } from './renderer-page';
import { attachWindowSecurity } from './security';
import { releaseSentinelOnSessionEnd } from './session-sentinel';
import { frameBackgroundColor, titleBarOverlayOptions } from './window-chrome';
import { attachWindowStateTracking, loadWindowState } from './window-state';
import { attachWindowSupervisor } from './window-supervisor';
import { forceForegroundWindow } from './windows-foreground';

// Per-dimension fraction of the work area for the first-run window.
// Sizing intent is in SCREEN AREA: 0.95 × 0.95 ≈ 90% of the screen —
// a per-dimension 0.8 reads as a much smaller ~64%-of-screen window.
const DEFAULT_WINDOW_FRACTION = 0.95;
const MIN_WIDTH = 880;
const MIN_HEIGHT = 600;

const logger = createLogger('startup');

let mainWindow: BrowserWindow | null = null;

/** The workbench page every window of this module shows. */
function workbenchPage(): RendererPage {
  return rendererPage(join(__dirname, '..', 'renderer', 'index.html'), process.env.ELECTRON_RENDERER_URL);
}

export function getMainWindow(): BrowserWindow | null {
  return mainWindow;
}

export function createMainWindow(): BrowserWindow {
  // Hide the native title bar so the renderer's own top toolbar is the
  // only chrome row. macOS keeps the traffic lights via `hiddenInset`;
  // Windows / Linux get a flush `titleBarOverlay` with min/max/close.
  const platformChrome =
    process.platform === 'darwin'
      ? {
          titleBarStyle: 'hiddenInset' as const,
          trafficLightPosition: { x: 14, y: 14 },
        }
      : {
          titleBarStyle: 'hidden' as const,
          titleBarOverlay: titleBarOverlayOptions(),
        };

  // Restore the previous window placement when valid; otherwise default
  // to 80% of the primary display's work area, centered.
  const restored = loadWindowState(MIN_WIDTH, MIN_HEIGHT);
  const { width: workW, height: workH } = screen.getPrimaryDisplay().workAreaSize;
  const defaultWidth = Math.max(MIN_WIDTH, Math.floor(workW * DEFAULT_WINDOW_FRACTION));
  const defaultHeight = Math.max(MIN_HEIGHT, Math.floor(workH * DEFAULT_WINDOW_FRACTION));

  const win = new BrowserWindow({
    x: restored?.x,
    y: restored?.y,
    width: restored?.width ?? defaultWidth,
    height: restored?.height ?? defaultHeight,
    minWidth: MIN_WIDTH,
    minHeight: MIN_HEIGHT,
    center: restored?.x === undefined,
    show: false,
    backgroundColor: frameBackgroundColor(),
    ...platformChrome,
    webPreferences: {
      preload: join(__dirname, '..', 'preload', 'index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      // Chromium's built-in PDF viewer is a plugin (default OFF in
      // Electron) — the response panel's blob PDF preview iframe stays
      // blank without it.
      plugins: true,
    },
  });
  logger.info(`${LAUNCH_MARKER} (+${process.uptime().toFixed(2)}s)`);

  if (restored?.maximized) win.maximize();
  if (restored?.fullscreen) win.setFullScreen(true);

  const page = workbenchPage();
  attachWindowSecurity(win, ownPageOnly(page.address));
  attachWindowStateTracking(win);
  attachWindowSupervisor(win);
  releaseSentinelOnSessionEnd(win);

  // Renderer is ready to receive `oh:protocol:url` once its load
  // completes (preload's `ipcRenderer.on` is wired before this fires).
  // Dev hot-reload re-fires this — `markRendererReadyAndDrain` is
  // idempotent and re-flushes anything queued during the reload.
  win.webContents.on('did-finish-load', markRendererReadyAndDrain);
  win.webContents.on('destroyed', resetRendererReady);

  // Stated before the page loads, so the renderer's first open already
  // finds the answer: a hidden launch mounts a window nobody has opened.
  const launchHidden = shouldLaunchHidden();
  const surfaceId = win.webContents.id;
  surfaceViewers.set(surfaceId, !launchHidden);
  win.webContents.once('destroyed', () => surfaceViewers.forget(surfaceId));

  // Startup milestones — the two renderer-side marks the log was blind
  // to: first paintable frame and load completion. One-shot listeners;
  // steady-state reloads don't spam the log.
  win.once('ready-to-show', () => {
    logger.info(`renderer first frame ready (+${process.uptime().toFixed(2)}s)`);
  });
  win.webContents.once('did-finish-load', () => {
    logger.info(`renderer loaded (+${process.uptime().toFixed(2)}s)`);
  });

  void page.load(win);

  // Hide-on-launch: skip the auto-show. Window stays invisible (but
  // mounted and hydrating in the background) until something — tray
  // click, dock click, deep link — calls `showMainWindow()`.
  //
  // Visible launches show NOW, not on `ready-to-show`: the frame
  // paints `backgroundColor` immediately and the renderer fills it in,
  // so launch feedback is instant instead of a multi-second silent gap
  // on a cold first run. Showing immediately also matters for the
  // post-install launch — the NSIS installer spawns this process, and
  // by the time a `ready-to-show`-gated window appeared, Windows'
  // foreground grant had lapsed and the window degraded to a taskbar
  // attention flash the user had to click. The native foreground
  // helper re-arms that grant (mocked keystroke +
  // AllowSetForegroundWindow) so the window actually fronts; it no-ops
  // off Windows.
  if (!launchHidden) {
    win.show();
    if (process.platform === 'win32') forceForegroundWindow(process.pid);
  }

  // Close intercept: hide instead of destroy. Real quit goes through
  // the lifecycle machine (tray Quit menu, `Cmd+Q`), which flips
  // `isQuitting` and destroys windows itself.
  win.on('close', (event) => {
    if (isQuitting()) return;
    event.preventDefault();
    win.hide();
    surfaceViewers.set(surfaceId, false);
    // The renderer outlives this hide — tell it the app "closed" so
    // session-scoped state (recently-closed terminal tabs) resets.
    sendToRendererWindow(win, 'windowHiddenToTray', {});
  });

  mainWindow = win;
  return win;
}

export function showMainWindow(): void {
  // Mid-teardown (dock 'activate' racing a quit): never recreate or
  // reveal a window the lifecycle machine is tearing down.
  if (isQuitting()) return;
  if (!mainWindow || mainWindow.isDestroyed()) {
    createMainWindow();
    return;
  }
  if (mainWindow.isMinimized()) mainWindow.restore();
  // Before the show, so the view channels are already refilling when
  // the window paints.
  surfaceViewers.set(mainWindow.webContents.id, true);
  mainWindow.show();
  mainWindow.focus();
}

/**
 * Takes every window the app has on screen off it, for a stretch in
 * which another program's window has the person, and answers with the
 * way back: the windows it took are shown again, the one the person was
 * in last and so in front. Not a close to the tray — the person closed
 * nothing, so no renderer is told the app closed.
 *
 * The pages keep drawing while their windows are off the screen. A
 * hidden window draws nothing on Windows, and would come back showing
 * what it showed when it left until its page caught up.
 */
export function hideOpenWindows(): () => void {
  const front = BrowserWindow.getFocusedWindow();
  const taken = BrowserWindow.getAllWindows().filter((win) => !win.isDestroyed() && win.isVisible());
  for (const win of taken) {
    win.webContents.setBackgroundThrottling(false);
    win.hide();
    if (win === mainWindow) surfaceViewers.set(win.webContents.id, false);
  }
  const frontLast = [...taken].sort((a, b) => Number(a === front) - Number(b === front));
  return () => {
    if (isQuitting()) return;
    for (const win of frontLast) {
      if (win.isDestroyed()) continue;
      if (win === mainWindow) showMainWindow();
      else win.show();
      win.webContents.setBackgroundThrottling(true);
    }
    // Another program had the foreground meanwhile, and Windows grants
    // a plain focus only to the program that has it.
    if (process.platform === 'win32') forceForegroundWindow(process.pid);
  };
}

/**
 * Open an additional window. Unlike the tray-resident primary, child
 * windows are destroyable on close, skip the launch-hidden gate, and
 * don't participate in window-state persistence (their bounds reset on
 * each open — a richer per-window persistence story can land later).
 *
 * They share the same React bundle and preload, so all the existing
 * mirror / RPC machinery works without changes. macOS lists each
 * window in the application Window menu automatically by title.
 *
 * Deep-link drain stays attached to the primary window only — secondary
 * windows are intentionally outside the `openheaders://` target until
 * we have a routing story.
 */
export function createChildWindow(): BrowserWindow {
  const platformChrome =
    process.platform === 'darwin'
      ? {
          titleBarStyle: 'hiddenInset' as const,
          trafficLightPosition: { x: 14, y: 14 },
        }
      : {
          titleBarStyle: 'hidden' as const,
          titleBarOverlay: titleBarOverlayOptions(),
        };

  const { width: workW, height: workH } = screen.getPrimaryDisplay().workAreaSize;
  const width = Math.max(MIN_WIDTH, Math.floor(workW * DEFAULT_WINDOW_FRACTION));
  const height = Math.max(MIN_HEIGHT, Math.floor(workH * DEFAULT_WINDOW_FRACTION));

  const win = new BrowserWindow({
    width,
    height,
    minWidth: MIN_WIDTH,
    minHeight: MIN_HEIGHT,
    title: app.getName(),
    show: false,
    backgroundColor: frameBackgroundColor(),
    ...platformChrome,
    webPreferences: {
      preload: join(__dirname, '..', 'preload', 'index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      // Same PDF-viewer plugin allowance as the main window — this
      // window hosts the identical workbench renderer.
      plugins: true,
    },
  });

  const page = workbenchPage();
  attachWindowSecurity(win, ownPageOnly(page.address));
  attachWindowSupervisor(win);

  void page.load(win);

  win.once('ready-to-show', () => {
    if (!isQuitting()) win.show();
  });
  return win;
}

/**
 * Resolve a path inside `apps/desktop/build/` for both dev and packaged
 * runs. `extraResources` in `package.json` copies `build/*.png` to the
 * root of `process.resourcesPath` at pack time.
 */
export function buildAssetPath(name: string): string {
  return app.isPackaged ? join(process.resourcesPath, name) : join(__dirname, '..', '..', 'build', name);
}
