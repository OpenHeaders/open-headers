/**
 * The `oh:rpc` door. Registered at module-load time so the renderer's
 * eager-mirror RPCs find a listener even when they arrive before
 * `installRpcHost` finishes. Calls wait on the engine-readiness gate
 * (`engine-readiness.ts`) then fall through to the engine's dispatcher.
 *
 * The engine populates `getOhRpcDispatcher()` (in `install-rpc-host.ts`)
 * once its setup completes; `main.ts` signals the gate when the boot
 * settles.
 *
 * An answer goes back with the sender's `send` — the call a broadcast
 * takes (`renderer-broadcast.ts`) — and not as an `invoke` reply.
 * Electron carries an `invoke` reply and a `send` on two pipes with no
 * order between them, so a write's answer reached the window before the
 * broadcast of that write and the window's next write read a mirror that
 * had not heard of it. On the one pipe, what main sends first arrives
 * first: a broadcast, then the answer to the call that caused it.
 */

import { ipcMain, type WebContents } from 'electron';
import { getOhRpcDispatcher } from '../install-rpc-host';
import type { EngineReadiness } from './engine-readiness';

const RPC_CHANNEL = 'oh:rpc';
const ANSWER_CHANNEL = 'oh:rpc:answer';

async function dispatch(readiness: EngineReadiness, raw: unknown): Promise<unknown> {
  let dispatcher = getOhRpcDispatcher();
  if (!dispatcher) {
    await readiness.whenReady();
    dispatcher = getOhRpcDispatcher();
  }
  if (!dispatcher) {
    return { __error: 'desktop main: oh:rpc dispatcher unavailable after engine boot' };
  }
  return dispatcher(raw);
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** Answer call `id`: its value, or the error the window's call rejects with. */
function answer(sender: WebContents, id: number, error: string | null, value: unknown): void {
  if (sender.isDestroyed()) return;
  try {
    sender.send(ANSWER_CHANNEL, id, error, value);
  } catch (err) {
    // A value that cannot cross the pipe: the call still gets its answer.
    sender.send(ANSWER_CHANNEL, id, messageOf(err), null);
  }
}

export function installRpcQueue(readiness: EngineReadiness): void {
  ipcMain.on(RPC_CHANNEL, (event, id: number, raw: unknown) => {
    void dispatch(readiness, raw).then(
      (value) => answer(event.sender, id, null, value),
      (error: unknown) => answer(event.sender, id, messageOf(error), null),
    );
  });

  // No listener teardown on quit: `before-quit` fires while renderer
  // windows are still alive and flushing state, so deregistering here
  // would leave their last calls unanswered. The listener dies with
  // the process.
}
