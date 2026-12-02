/**
 * Sandbox iframe transport — the browser page's leg of the script
 * broker ⇄ runtime protocol (`@openheaders/core/scripts/broker`). A
 * page that runs scripts mounts ONE hidden iframe of its sandbox realm
 * and drives the runtime inside it over `postMessage`: the extension's
 * workbench page mounts the manifest-declared `sandbox.html` by URL (a
 * unique opaque origin, `'unsafe-eval'` scoped to it by the manifest's
 * sandbox CSP), the served web tab mounts core's self-contained
 * sandbox document as `srcdoc` (no network, no served page — an
 * offline tab runs its scripts too).
 *
 * The frame's lifecycle is the shared one (`./sandbox-frame`): mounted
 * on the first run, ready on the realm's `sandbox.ready`, removed on
 * `close` (the broker's idle timer / shutdown) so the next run mounts
 * afresh, and a loaded frame that never announces its runtime rejects
 * with the honest sentence. Up messages are accepted only from the
 * mounted frame's window — another frame's post never reaches the
 * broker.
 */

import type { SandboxTransport } from '@openheaders/core/scripts/broker';
import { createSandboxFrame, type SandboxFrameSource } from './sandbox-frame';

export { SANDBOX_READY_GRACE_MS } from './sandbox-frame';

/** The mounted frame's test id — the e2e gates find the realm by it. */
export const SANDBOX_IFRAME_TEST_ID = 'oh-page-script-sandbox';

export const SANDBOX_NOT_READY_MESSAGE = 'The script sandbox loaded without announcing its runtime.';

/** What the frame mounts: a sandbox page by URL, or core's
 *  self-contained sandbox document (`scriptSandboxDocument`) inline. */
export type IframeSandboxTransportOptions = SandboxFrameSource;

function isWireObject(data: unknown): data is object {
  return typeof data === 'object' && data !== null;
}

function isRuntimeReady(data: unknown): boolean {
  return isWireObject(data) && 'type' in data && data.type === 'sandbox.ready';
}

/** The broker's `createTransport` dependency over a sandbox iframe of the realm. */
export function createIframeSandboxTransport(
  options: IframeSandboxTransportOptions,
): (onUp: (message: unknown) => void) => SandboxTransport {
  return (onUp) =>
    createSandboxFrame({
      source: options,
      testId: SANDBOX_IFRAME_TEST_ID,
      isReady: isRuntimeReady,
      notReadyMessage: SANDBOX_NOT_READY_MESSAGE,
      onMessage: (data) => {
        if (isWireObject(data)) onUp(data);
      },
    });
}
