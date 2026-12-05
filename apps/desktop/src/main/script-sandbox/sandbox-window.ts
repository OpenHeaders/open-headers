/**
 * Hidden script-sandbox window — the Electron lifecycle half of the
 * desktop's Safe-mode script runtime. Owns exactly one invisible
 * BrowserWindow that loads `renderer/sandbox.html` (the React-free
 * runner page) under the hardest renderer posture we have:
 * `sandbox: true`, context isolation, no Node integration, and only
 * the minimal `preload/sandbox.js` postMessage bridge.
 *
 * The host-neutral broker (`@openheaders/oracle-host-node/daemon`)
 * drives this through the {@link SandboxTransport} seam so its
 * lifecycle/timeout/tiering logic unit-tests against a fake transport:
 *   • created lazily on the first `ensureReady()`, reused after;
 *   • a crashed/killed renderer (`render-process-gone`) drops the
 *     handle, so the next run respawns a fresh window;
 *   • `close()` destroys the window (idle timer / shutdown).
 *
 * IPC channels mirror `src/preload/sandbox.ts` verbatim: the preload
 * forwards the page's `sandbox.ready` / `script.result` /
 * `script.host-request` posts up on `oh:script-sandbox:up`, and relays
 * whatever arrives on `oh:script-sandbox:down` back into the page.
 *
 * The window never moves: its navigation rule is "nowhere", so a
 * script cannot take the window — and the bridge its preload carries —
 * to another page. And a message on the up channel is taken from the
 * room alone (`room-sender.ts`): the live window's top frame, showing
 * the room's page.
 */

import { join } from 'node:path';
import type { SandboxTransport } from '@openheaders/oracle-host-node/daemon';
import { BrowserWindow, ipcMain } from 'electron';
import { createLogger } from '../bootstrap/logger';
import { NOWHERE } from '../bootstrap/navigation-rule';
import { rendererPage } from '../bootstrap/renderer-page';
import { attachWindowSecurity } from '../bootstrap/security';
import { isFromRoom } from './room-sender';

const logger = createLogger('script-sandbox');

const UP_CHANNEL = 'oh:script-sandbox:up';
const DOWN_CHANNEL = 'oh:script-sandbox:down';

let liveSandboxWindow: BrowserWindow | null = null;

/**
 * The OS process behind the live sandbox window, or null while none is
 * up — how the activity monitor tells this renderer from a workbench
 * window's.
 */
export function scriptSandboxProcessId(): number | null {
  if (liveSandboxWindow === null || liveSandboxWindow.isDestroyed()) return null;
  return liveSandboxWindow.webContents.getOSProcessId() || null;
}

export function createSandboxWindowTransport(onUp: (message: unknown) => void): SandboxTransport {
  let win: BrowserWindow | null = null;
  let readyPromise: Promise<void> | null = null;

  const devUrl = process.env.ELECTRON_RENDERER_URL;
  const roomPage = rendererPage(
    join(__dirname, '..', 'renderer', 'sandbox.html'),
    devUrl ? `${devUrl}/sandbox.html` : undefined,
  );

  // One process-wide listener; takes a message from the live room
  // alone, so a stale window's late messages, any other renderer and a
  // frame that is not the room's own page can't inject.
  ipcMain.on(UP_CHANNEL, (event, message: unknown) => {
    if (!win || !isFromRoom(event, win, roomPage.address, process.platform)) return;
    onUp(message);
  });

  const dropWindow = (): void => {
    win = null;
    liveSandboxWindow = null;
    readyPromise = null;
  };

  const spawn = (): Promise<void> => {
    const created = new BrowserWindow({
      show: false,
      webPreferences: {
        preload: join(__dirname, '..', 'preload', 'sandbox.js'),
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
      },
    });
    attachWindowSecurity(created, NOWHERE);
    // A peer connection's datagrams are held by no page policy.
    created.webContents.setWebRTCIPHandlingPolicy('disable_non_proxied_udp');
    win = created;
    liveSandboxWindow = created;

    const ready = new Promise<void>((resolve, reject) => {
      let settled = false;
      const readyListener = (event: Electron.IpcMainEvent, message: unknown): void => {
        if (!isFromRoom(event, created, roomPage.address, process.platform)) return;
        const data = message as { type?: unknown } | null;
        if (!data || data.type !== 'sandbox.ready') return;
        settled = true;
        ipcMain.removeListener(UP_CHANNEL, readyListener);
        resolve();
      };
      ipcMain.on(UP_CHANNEL, readyListener);
      created.webContents.once('did-fail-load', (_e, code, description) => {
        if (settled) return;
        settled = true;
        ipcMain.removeListener(UP_CHANNEL, readyListener);
        reject(new Error(`sandbox page failed to load (${code}: ${description})`));
      });
    });

    created.webContents.on('render-process-gone', (_event, details) => {
      logger.warn('sandbox renderer gone — respawning on next run', { reason: details.reason });
      if (!created.isDestroyed()) created.destroy();
      dropWindow();
    });
    created.on('closed', dropWindow);

    return Promise.all([roomPage.load(created), ready]).then(() => {
      logger.info('sandbox window ready');
    });
  };

  return {
    ensureReady(): Promise<void> {
      if (win && !win.isDestroyed() && readyPromise) return readyPromise;
      readyPromise = spawn().catch((err: unknown) => {
        // A failed spawn must not poison every later run.
        if (win && !win.isDestroyed()) win.destroy();
        dropWindow();
        throw err;
      });
      return readyPromise;
    },
    post(message: unknown): void {
      if (!win || win.isDestroyed()) return;
      win.webContents.send(DOWN_CHANNEL, message);
    },
    close(reason: 'idle' | 'shutdown'): void {
      if (win && !win.isDestroyed()) {
        win.destroy();
        logger.info(`sandbox window closed (${reason})`);
      }
      dropWindow();
    },
  };
}
