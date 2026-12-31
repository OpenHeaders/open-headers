/**
 * Script broker — the oracle hosts' composition of the host-neutral
 * broker (`@openheaders/core/scripts/broker`): the same broker every
 * host runs, with the one mirror-side read filled in — the script
 * packages of the run's workspace for `oh.require`, off the in-memory
 * sync cache. The desktop wires two of these (the hidden sandboxed renderer
 * and the full-Node `utilityProcess` worker), the served web tab one
 * over its sandbox iframe. A host whose scripts run in rooms composes
 * none (`./room-runs`).
 */

import type { ScriptPackageModule } from '@openheaders/core/scripts';
import {
  type ScriptBrokerDeps as CoreScriptBrokerDeps,
  createScriptBroker as createCoreScriptBroker,
  type ScriptBroker,
} from '@openheaders/core/scripts/broker';
import { listRunScriptPackages } from './run-script-packages';

export type {
  RunScriptOptions,
  SandboxTransport,
  ScriptBroker,
  ScriptHostRequestHandler,
} from '@openheaders/core/scripts/broker';

export interface ScriptBrokerDeps extends Omit<CoreScriptBrokerDeps, 'listScriptPackages'> {
  /** Workspace script packages for `oh.require` (the run's workspace).
   *  Defaults to the live sync-cache read. */
  listScriptPackages?: (workspaceId: string | null) => ScriptPackageModule[];
}

export function createScriptBroker(deps: ScriptBrokerDeps): ScriptBroker {
  return createCoreScriptBroker({
    createTransport: deps.createTransport,
    handleHostRequest: deps.handleHostRequest,
    listScriptPackages: deps.listScriptPackages ?? listRunScriptPackages,
  });
}
