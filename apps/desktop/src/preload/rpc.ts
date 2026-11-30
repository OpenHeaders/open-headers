/**
 * `oh.invoke` / `oh.onBroadcast` — the bridge RPC channel + broadcast
 * subscription (`syncBroadcast`, `awarenessBroadcast`, plus future
 * entity-store-change broadcasts).
 *
 * A call is a `send` and its answer arrives as a message, on the pipe
 * the broadcasts arrive on (`main/bootstrap/rpc-queue.ts` says why): a
 * broadcast main sent before an answer has reached its handlers before
 * the call resolves.
 */

import { ipcRenderer } from 'electron';

const RPC_CHANNEL = 'oh:rpc';
const ANSWER_CHANNEL = 'oh:rpc:answer';
const BROADCAST_CHANNEL = 'oh:broadcast';

export interface BroadcastEnvelope {
  type: string;
  payload: unknown;
}

interface PendingCall {
  resolve(value: unknown): void;
  reject(error: Error): void;
}

const pendingCalls = new Map<number, PendingCall>();
let lastCallId = 0;

ipcRenderer.on(ANSWER_CHANNEL, (_event, id: number, error: string | null, value: unknown) => {
  const call = pendingCalls.get(id);
  if (!call) return;
  pendingCalls.delete(id);
  if (error === null) call.resolve(value);
  else call.reject(new Error(error));
});

export const rpc = {
  invoke(message: Record<string, unknown>): Promise<unknown> {
    return new Promise((resolve, reject) => {
      lastCallId += 1;
      const id = lastCallId;
      pendingCalls.set(id, { resolve, reject });
      try {
        ipcRenderer.send(RPC_CHANNEL, id, message);
      } catch (error) {
        pendingCalls.delete(id);
        throw error;
      }
    });
  },
  onBroadcast(handler: (envelope: BroadcastEnvelope) => void): () => void {
    const listener = (_event: Electron.IpcRendererEvent, envelope: BroadcastEnvelope): void => {
      handler(envelope);
    };
    ipcRenderer.on(BROADCAST_CHANNEL, listener);
    return () => {
      ipcRenderer.removeListener(BROADCAST_CHANNEL, listener);
    };
  },
};
