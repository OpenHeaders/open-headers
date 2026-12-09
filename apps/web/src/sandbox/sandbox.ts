/**
 * The served tab's script sandbox — the frame its script rooms live in
 * (`@openheaders/script-room/browser/sandbox-page`).
 * `vite.sandbox-plugin.ts` bundles this entry standalone into core's
 * self-contained sandbox document (`scriptSandboxDocument` — the script
 * inline, the policy as a meta tag: a unique opaque origin by the
 * frame's sandbox attribute, nothing loaded from anywhere, no network
 * of its own, no code made at run time) and the tab mounts that
 * document hidden as `srcdoc`.
 *
 * A request's script runs in an engine compiled to WebAssembly, on a
 * worker this frame starts from the text the build handed in; the
 * frame's own thread runs no script and no engine. It relays: a worker
 * for each thread the tab names, what is said passed on both ways, and
 * a worker ended when the tab says so — the one thing that stops a
 * script no deadline reaches.
 */

import roomWorkerText from 'virtual:room-worker-text';
import { serveSandboxPage } from '@openheaders/script-room/browser/sandbox-page';

serveSandboxPage(roomWorkerText);
