/**
 * The script sandbox page (ARCHITECTURE §19) — the extension's
 * `sandbox.html` entry: the frame a page's script rooms live in
 * (`@openheaders/script-room/browser/sandbox-page`).
 *
 * The page is served by the manifest under `sandbox.pages` — a unique
 * opaque origin, no chrome.* access, no load or call that leaves it —
 * and is the one place of the extension that may compile WebAssembly.
 * A request's script runs in an engine compiled to that, on a worker
 * this page starts from the text the build handed in; the page's own
 * thread runs no script and no engine. It relays: a worker for each
 * thread its parent page names, what is said passed on both ways, and
 * a worker ended when its parent says so — the one thing that stops a
 * script no deadline reaches.
 *
 * Any extension page may mount it: the offscreen document does for a
 * send's scripts, the workbench page for its in-page sessions' hooks.
 */

import roomWorkerText from 'virtual:room-worker-text';
import { serveSandboxPage } from '@openheaders/script-room/browser/sandbox-page';

serveSandboxPage(roomWorkerText);
