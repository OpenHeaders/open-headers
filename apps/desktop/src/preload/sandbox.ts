/**
 * Sandbox-window preload — the minimal IPC ⇄ postMessage bridge between
 * the main process's link to its script rooms
 * (`main/script-sandbox/room-window-link.ts`) and the rooms' page
 * (`renderer/sandbox/room-page.ts`).
 *
 * The page is top-level, so both directions ride `window.postMessage`
 * on its own window: message events dispatch to listeners in BOTH
 * worlds (the page's main world and this isolated world), which is the
 * whole bridge — no `contextBridge` surface, nothing exposed to the
 * page beyond plain data messages.
 *
 * Up goes what a frame says of a thread and the page's one word that it
 * listens, and nothing else: what this bridge itself posted down is
 * heard here too, and is neither.
 */

import { frameListens, saidOfThread } from '@openheaders/script-room/browser/frame-link';
import { ipcRenderer } from 'electron';

const SCRIPT_SANDBOX_UP_CHANNEL = 'oh:script-sandbox:up';
const SCRIPT_SANDBOX_DOWN_CHANNEL = 'oh:script-sandbox:down';

window.addEventListener('message', (event: MessageEvent<unknown>) => {
  if (event.source !== window) return;
  if (frameListens(event.data) || saidOfThread(event.data)) ipcRenderer.send(SCRIPT_SANDBOX_UP_CHANNEL, event.data);
});

ipcRenderer.on(SCRIPT_SANDBOX_DOWN_CHANNEL, (_event, message: unknown) => {
  window.postMessage(message, '*');
});
