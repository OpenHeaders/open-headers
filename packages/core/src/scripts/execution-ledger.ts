/**
 * Execution ledger — the script executions a host started and has not
 * seen settle, and the one decision every `oh.*` host request passes:
 * is it answered, under which variable scope, and on which ground —
 * the workspace and the person the execution's other calls are held to.
 *
 * The execution id on a host request is the runtime's word, and the
 * runtime is the untrusted side: a host answers only for an execution
 * it opened itself and has not closed. A request under any other id —
 * one the host never minted, or one whose script has ended — is
 * refused, so nothing that reaches the runtime's channel can draw an
 * answer the host did not start a script for, and a script's call made
 * after its run is not served outside the run's tier and scope.
 *
 * An execution opened under `'chain'` (a workflow step's script) keeps
 * the read-only tier for as long as it is open: `oh.sendRequest` and
 * `oh.variables.set` are refused — a scheduled background refresh must
 * not send unmetered extra requests or write workspace state.
 *
 * Every script host keeps one: the shared broker (`./broker`), the
 * extension worker's offscreen host, and a host whose scripts run in
 * rooms.
 */

import type { ScriptHostRequest, ScriptHostResponse, ScriptRunGround, ScriptVariableScope } from './index';

/** The host-API tier an execution runs under. */
export type ScriptHostContext = 'interactive' | 'chain';

export interface ExecutionTerms {
  /** Default `'interactive'`. */
  hostContext?: ScriptHostContext;
  /** What `oh.variables.get` and `oh.vault.get` read for this execution. */
  scope?: ScriptVariableScope;
  /** Where this execution stands: the workspace and the person its other calls are held to. */
  ground?: ScriptRunGround;
}

export type HostRequestAdmission =
  | { admitted: true; scope: ScriptVariableScope | null; ground: ScriptRunGround | null }
  | { admitted: false; response: Extract<ScriptHostResponse, { ok: false }> };

export interface ExecutionLedger {
  /** The host starts an execution under `executionId`. */
  open(executionId: string, terms?: ExecutionTerms): void;
  /** The execution settled, by its result or by the host giving up on it. */
  close(executionId: string): void;
  /** Whether the host answers `request`, and the scope it answers under. */
  admit(request: ScriptHostRequest): HostRequestAdmission;
}

/** Host ops refused to a chain execution. */
const CHAIN_REFUSED_OPS: ReadonlySet<ScriptHostRequest['op']> = new Set(['sendRequest', 'variables.set']);

export const EXECUTION_ENDED_MESSAGE =
  'the script that made this call is not running — an oh.* call is answered only while its script runs';

function refusal(request: ScriptHostRequest, error: string): HostRequestAdmission {
  return {
    admitted: false,
    response: { executionId: request.executionId, rpcId: request.rpcId, ok: false, error },
  };
}

export function createExecutionLedger(): ExecutionLedger {
  const open = new Map<string, ExecutionTerms>();
  return {
    open(executionId, terms = {}) {
      open.set(executionId, terms);
    },
    close(executionId) {
      open.delete(executionId);
    },
    admit(request) {
      const terms = open.get(request.executionId);
      if (terms === undefined) return refusal(request, EXECUTION_ENDED_MESSAGE);
      if (terms.hostContext === 'chain' && CHAIN_REFUSED_OPS.has(request.op)) {
        const api = request.op === 'sendRequest' ? 'oh.sendRequest' : 'oh.variables.set';
        return refusal(
          request,
          `${api} is not available in workflow runs — step scripts are read-only (captures publish values; requests belong to steps)`,
        );
      }
      return { admitted: true, scope: terms.scope ?? null, ground: terms.ground ?? null };
    },
  };
}
