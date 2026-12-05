/**
 * Script runtimes — the desktop's composition root. Two runtimes over
 * the SAME `oh.*` host-RPC servicing, registered as the spine's
 * {@link HostScriptCapabilities}, so the node executor
 * (`execute-request-rpc`) and the chain runner inject script runners on
 * this host:
 *
 *   • Safe: a script runs in the engine's room, on a worker inside one
 *     hidden sandboxed window (`./safe-room-runs`), behind the ledger
 *     every host's rooms stand behind (`createRoomScriptRuns`);
 *   • Developer: the full-Node `utilityProcess` worker, behind the
 *     host-neutral broker over its transport (`./worker-transport`).
 *
 * Which runtime a local interactive send rides is the per-workspace,
 * host-local `OH.scriptExecutionModes` slot's call — resolved in the
 * spine, not here.
 *
 * The Developer broker keeps the chain read-only tier too: chains
 * never resolve the Developer runtime, but the tier gate is defense in
 * depth, not the policy's only home.
 */

import {
  createRoomScriptRuns,
  createScriptBroker,
  handleScriptHostRequest,
  setHostScriptCapabilities,
} from '@openheaders/oracle-host-node/daemon';
import { safeRoomRuns } from './safe-room-runs';
import { openRoomWindow } from './sandbox-window';
import { createScriptWorkerTransport } from './worker-transport';

export interface ScriptSandboxHandle {
  dispose(): void;
}

export function installScriptSandbox(): ScriptSandboxHandle {
  const safeRuns = createRoomScriptRuns({
    openRuns: (answer) => safeRoomRuns(answer, openRoomWindow),
    handleHostRequest: handleScriptHostRequest,
  });
  const developerBroker = createScriptBroker({
    createTransport: createScriptWorkerTransport,
    handleHostRequest: handleScriptHostRequest,
  });
  setHostScriptCapabilities({
    safe: {
      mode: 'safe',
      runScript: (opts) => safeRuns.runScript(opts),
      endSession: (sessionId) => safeRuns.endSession(sessionId),
    },
    developer: {
      mode: 'developer',
      runScript: (opts) => developerBroker.runScript(opts),
      endSession: (sessionId) => developerBroker.endSession(sessionId),
    },
  });
  return {
    dispose(): void {
      setHostScriptCapabilities(null);
      safeRuns.dispose();
      developerBroker.dispose();
    },
  };
}
