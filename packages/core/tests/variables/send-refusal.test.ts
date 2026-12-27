/**
 * `refusesSend` — the one rule every send gate applies by reason: a
 * secret manager's typed failure refuses the send, and so does a mock
 * the workspace holds that gives no address; every other miss rides as
 * written.
 *
 * `waitsForValue` — the one rule every surface that marks a miss
 * applies: a mock the workspace holds that gives no address waits, and
 * every other reason is a miss.
 */

import {
  buildPostResolveError,
  type ResolutionErrorReason,
  refusesSend,
  waitsForValue,
} from '@openheaders/core/variables';
import { describe, expect, it } from 'vitest';

const error = (reference: string, reason: ResolutionErrorReason) => buildPostResolveError(reference, reason, undefined);

describe('refusesSend', () => {
  it("a secret manager's typed failure refuses the send, whatever the fix", () => {
    expect(refusesSend(error('vault.token', 'secret-authorization-required'))).toBe(true);
    expect(refusesSend(error('vault.token', 'secret-not-found'))).toBe(true);
    expect(refusesSend(error('vault.token', 'secret-unavailable'))).toBe(true);
    expect(refusesSend(error('vault.token', 'secret-broker-unreachable'))).toBe(true);
  });

  it('a mock the workspace holds that gives no address refuses the send, whatever stands between', () => {
    expect(refusesSend(error('mock.notes', 'mock-not-running'))).toBe(true);
    expect(refusesSend(error('mock.notes', 'mock-no-place'))).toBe(true);
    expect(refusesSend(error('mock.notes', 'mock-unasked'))).toBe(true);
    expect(refusesSend(error('mock.notes', 'mock-unreachable'))).toBe(true);
  });

  it('a key no mock holds, and a mock named where no request is written, ride as written', () => {
    expect(refusesSend(error('mock.nope', 'unset-in-scope'))).toBe(false);
    expect(refusesSend(error('mock.notes', 'mock-out-of-context'))).toBe(false);
  });

  it('a plain miss rides as written — nowhere in the chain, an unset scope, a bad namespace, an empty reference, a step outside a run', () => {
    expect(refusesSend(error('waat', 'unresolved'))).toBe(false);
    expect(refusesSend(error('env.HOST', 'unset-in-scope'))).toBe(false);
    expect(refusesSend(error('vault.plain', 'unset-in-scope'))).toBe(false);
    expect(refusesSend(error('foo.X', 'unknown-namespace'))).toBe(false);
    expect(refusesSend(error('', 'empty'))).toBe(false);
    expect(refusesSend(error('step.s1.token', 'step-out-of-context'))).toBe(false);
    expect(refusesSend(error('call.path.id', 'call-out-of-context'))).toBe(false);
    expect(refusesSend(error('env.HOST', 'invalid-resolved-value'))).toBe(false);
  });
});

describe('waitsForValue', () => {
  it('a mock the workspace holds that gives no address waits, whatever stands between', () => {
    expect(waitsForValue(error('mock.notes', 'mock-not-running'))).toBe(true);
    expect(waitsForValue(error('mock.notes', 'mock-no-place'))).toBe(true);
    expect(waitsForValue(error('mock.notes', 'mock-unasked'))).toBe(true);
    expect(waitsForValue(error('mock.notes', 'mock-unreachable'))).toBe(true);
  });

  it('a key no mock holds, and a mock named where no request is written, are misses', () => {
    expect(waitsForValue(error('mock.nope', 'unset-in-scope'))).toBe(false);
    expect(waitsForValue(error('mock.notes', 'mock-out-of-context'))).toBe(false);
  });

  it("a secret manager's typed failure refuses a send and is still a miss to mend", () => {
    expect(waitsForValue(error('vault.token', 'secret-authorization-required'))).toBe(false);
    expect(waitsForValue(error('vault.token', 'secret-not-found'))).toBe(false);
    expect(waitsForValue(error('vault.token', 'secret-unavailable'))).toBe(false);
    expect(waitsForValue(error('vault.token', 'secret-broker-unreachable'))).toBe(false);
  });

  it('every plain miss is a miss', () => {
    expect(waitsForValue(error('waat', 'unresolved'))).toBe(false);
    expect(waitsForValue(error('env.HOST', 'unset-in-scope'))).toBe(false);
    expect(waitsForValue(error('foo.X', 'unknown-namespace'))).toBe(false);
    expect(waitsForValue(error('', 'empty'))).toBe(false);
    expect(waitsForValue(error('step.s1.token', 'step-out-of-context'))).toBe(false);
    expect(waitsForValue(error('call.path.id', 'call-out-of-context'))).toBe(false);
    expect(waitsForValue(error('env.HOST', 'invalid-resolved-value'))).toBe(false);
  });
});
