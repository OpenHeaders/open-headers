/**
 * Execution ledger — the one decision every `oh.*` host request passes:
 * a request is answered only for an execution the host opened and has
 * not closed, under that execution's scope, and a chain execution keeps
 * the read-only tier for as long as it is open.
 */

import type { ScriptHostRequest, ScriptRunGround, ScriptVariableScope } from '@openheaders/core/scripts';
import { createExecutionLedger, EXECUTION_ENDED_MESSAGE } from '@openheaders/core/scripts/execution-ledger';
import { describe, expect, it } from 'vitest';

const snapshot = {
  method: 'GET' as const,
  url: 'https://api.openheaders.io/x',
  headers: [],
  params: [],
  pathParams: [],
  body: { type: 'none' as const },
};

function hostRequest(executionId: string, op: 'variables.get' | 'variables.set' | 'vault.get' | 'sendRequest') {
  const base = { executionId, rpcId: `${executionId}:1` };
  const request: ScriptHostRequest =
    op === 'variables.set'
      ? { ...base, op, name: 'n', value: 'v' }
      : op === 'variables.get'
        ? { ...base, op, name: 'n' }
        : op === 'vault.get'
          ? { ...base, op, ref: 'r' }
          : { ...base, op, request: snapshot };
  return request;
}

describe('execution ledger', () => {
  it('refuses a request under an id the host never opened', () => {
    const ledger = createExecutionLedger();
    const admission = ledger.admit(hostRequest('forged-by-sibling', 'vault.get'));
    expect(admission).toEqual({
      admitted: false,
      response: {
        executionId: 'forged-by-sibling',
        rpcId: 'forged-by-sibling:1',
        ok: false,
        error: EXECUTION_ENDED_MESSAGE,
      },
    });
  });

  it('admits every op of an open interactive execution, with no scope and no ground when it carries none', () => {
    const ledger = createExecutionLedger();
    ledger.open('exec-1');
    for (const op of ['variables.get', 'variables.set', 'vault.get', 'sendRequest'] as const) {
      expect(ledger.admit(hostRequest('exec-1', op))).toEqual({ admitted: true, scope: null, ground: null });
    }
  });

  it("admits under the execution's own scope", () => {
    const ledger = createExecutionLedger();
    const scope: ScriptVariableScope = { readVariable: async () => 'scoped', takeWorkspaceVariable: () => {} };
    ledger.open('exec-1', { scope });
    ledger.open('exec-2');
    expect(ledger.admit(hostRequest('exec-1', 'variables.get'))).toEqual({ admitted: true, scope, ground: null });
    expect(ledger.admit(hostRequest('exec-2', 'variables.get'))).toEqual({ admitted: true, scope: null, ground: null });
  });

  it("admits on the execution's own ground, never another's", () => {
    const ledger = createExecutionLedger();
    const ground: ScriptRunGround = { workspaceId: 'ws-2', actsFor: 'user-john-doe' };
    ledger.open('exec-1', { ground });
    ledger.open('exec-2', { ground: { workspaceId: 'ws-1', actsFor: null } });
    for (const op of ['variables.set', 'vault.get', 'sendRequest'] as const) {
      expect(ledger.admit(hostRequest('exec-1', op))).toEqual({ admitted: true, scope: null, ground });
    }
    expect(ledger.admit(hostRequest('exec-2', 'variables.set'))).toEqual({
      admitted: true,
      scope: null,
      ground: { workspaceId: 'ws-1', actsFor: null },
    });
  });

  it('refuses a request once its execution is closed', () => {
    const ledger = createExecutionLedger();
    ledger.open('exec-1', { hostContext: 'chain' });
    ledger.close('exec-1');
    for (const op of ['variables.get', 'variables.set', 'sendRequest'] as const) {
      const admission = ledger.admit(hostRequest('exec-1', op));
      expect(admission.admitted).toBe(false);
      if (!admission.admitted) expect(admission.response.error).toBe(EXECUTION_ENDED_MESSAGE);
    }
  });

  it('keeps a chain execution read-only: the two writes are refused, the reads admitted', () => {
    const ledger = createExecutionLedger();
    ledger.open('exec-1', { hostContext: 'chain' });
    for (const op of ['sendRequest', 'variables.set'] as const) {
      const admission = ledger.admit(hostRequest('exec-1', op));
      expect(admission.admitted).toBe(false);
      if (!admission.admitted) expect(admission.response.error).toMatch(/not available in workflow runs/);
    }
    for (const op of ['variables.get', 'vault.get'] as const) {
      expect(ledger.admit(hostRequest('exec-1', op)).admitted).toBe(true);
    }
  });
});
