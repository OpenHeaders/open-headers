/**
 * Per-window security hardening, plus the app-wide permission policy.
 *
 * Two per-window guards, both default-on:
 *   - `setWindowOpenHandler` denies every `window.open` / `target=
 *     "_blank"` / `shell` request from the renderer. Legitimate "open in
 *     browser" affordances must go through a dedicated RPC that calls
 *     `shell.openExternal` in the main process.
 *   - `will-navigate` + `will-redirect` hold the window to the rule it
 *     states when it is made (`navigation-rule.ts`): its own page and
 *     nowhere else, or nowhere at all. Vite HMR uses module-graph
 *     updates, not navigation events, so HMR keeps working; a full
 *     reload asks for the window's own page.
 *
 * Attached to every BrowserWindow created (the primary tray window, a
 * second workbench window, the script room's hidden window), each with
 * its own rule — there is no default: a window that does not say where
 * it may go cannot be attached.
 *
 * The permission policy is session-wide (every window rides the default
 * session — no partitions anywhere): an explicit allowlist of the two
 * permissions the workbench actually uses, everything else denied.
 */

import { type BrowserWindow, session } from 'electron';
import { createLogger } from './logger';
import { mayNavigate, type WindowNavigationRule } from './navigation-rule';

const logger = createLogger('security');

/**
 * Chromium permissions the renderer legitimately exercises:
 * `clipboard-sanitized-write` backs every copy affordance
 * (`navigator.clipboard.writeText`), `fullscreen` the response-preview
 * media controls. Camera, microphone, geolocation, notifications, and
 * the rest have no consumer — denied.
 */
const ALLOWED_PERMISSIONS = new Set(['clipboard-sanitized-write', 'fullscreen']);

/** Install the deny-by-default permission policy on the default session. */
export function installPermissionPolicy(): void {
  session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
    const allowed = ALLOWED_PERMISSIONS.has(permission);
    if (!allowed) logger.warn('denied permission request', { permission });
    callback(allowed);
  });
  session.defaultSession.setPermissionCheckHandler((_webContents, permission) => ALLOWED_PERMISSIONS.has(permission));
}

export function attachWindowSecurity(win: BrowserWindow, navigation: WindowNavigationRule): void {
  win.webContents.setWindowOpenHandler(({ url }) => {
    logger.warn('blocked window.open', { url });
    return { action: 'deny' };
  });

  win.webContents.on('will-navigate', (event, url) => {
    if (mayNavigate(navigation, url, process.platform)) return;
    event.preventDefault();
    logger.warn('blocked navigation', { url });
  });

  win.webContents.on('will-redirect', (event, url) => {
    if (mayNavigate(navigation, url, process.platform)) return;
    event.preventDefault();
    logger.warn('blocked redirect', { url });
  });
}
