/**
 * The hidden window the desktop app's script rooms live in — the
 * Electron half of the rooms' link (`./room-window-link`, which decides
 * when a window is made, what is said to it and when it is closed).
 *
 * The window loads `renderer/sandbox.html` under the hardest renderer
 * posture the app has: `sandbox: true`, context isolation, no Node
 * integration, and the minimal `preload/sandbox.js` bridge. Its page
 * runs no script of a request's: it starts a worker for each room's
 * thread and passes on what is said (`renderer/sandbox/room-page.ts`).
 *
 * IPC channels mirror `src/preload/sandbox.ts` verbatim: the preload
 * forwards what the page says up on `oh:script-sandbox:up`, and relays
 * whatever arrives on `oh:script-sandbox:down` back into the page.
 *
 * The window never moves: its navigation rule is "nowhere", so nothing
 * can take the window — and the bridge its preload carries — to another
 * page. It keeps a peer connection off plain datagrams. And a message
 * on the up channel is taken from the room alone (`room-sender.ts`):
 * this window's top frame, showing the room's page.
 */

import { join } from 'node:path';
import { BrowserWindow, ipcMain } from 'electron';
import { createLogger } from '../bootstrap/logger';
import { NOWHERE } from '../bootstrap/navigation-rule';
import { rendererPage } from '../bootstrap/renderer-page';
import { attachWindowSecurity } from '../bootstrap/security';
import { isFromRoom } from './room-sender';
import type { RoomWindowOpener } from './room-window-link';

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

export const openRoomWindow: RoomWindowOpener = (events) => {
  const devUrl = process.env.ELECTRON_RENDERER_URL;
  const roomPage = rendererPage(
    join(__dirname, '..', 'renderer', 'sandbox.html'),
    devUrl ? `${devUrl}/sandbox.html` : undefined,
  );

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
  liveSandboxWindow = created;

  // Another renderer, a frame that is not the room's own page and a
  // window that is gone are strangers on the channel.
  const fromPage = (event: Electron.IpcMainEvent, message: unknown): void => {
    if (isFromRoom(event, created, roomPage.address, process.platform)) events.heard(message);
  };
  ipcMain.on(UP_CHANNEL, fromPage);

  created.webContents.on('did-finish-load', () => events.loaded());
  created.webContents.on('did-fail-load', (_event, code, description) =>
    events.went({ way: 'load-failed', code, description }),
  );
  created.webContents.on('render-process-gone', (_event, details) =>
    events.went({ way: 'process-gone', reason: details.reason }),
  );
  created.on('closed', () => {
    ipcMain.removeListener(UP_CHANNEL, fromPage);
    if (liveSandboxWindow === created) liveSandboxWindow = null;
    logger.info('script rooms window closed');
    events.went({ way: 'closed' });
  });

  // A load that failed is told by the window's own event above.
  roomPage.load(created).catch(() => {});
  logger.info('script rooms window opened');

  return {
    post(message) {
      if (!created.isDestroyed()) created.webContents.send(DOWN_CHANNEL, message);
    },
    close() {
      if (!created.isDestroyed()) created.destroy();
    },
  };
};
