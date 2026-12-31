/**
 * The server page's proof of its approver: who a provider sign-in said
 * stands at a browser, kept for ONE pending record. The table names a
 * person and decides nothing — these rows hold what it will and will
 * not name.
 */

import { describe, expect, it } from 'vitest';
import { createApproverProofs } from '../../../src/daemon/oauth/approver-proof';

const ALICE = { userId: 'user-alice', email: 'alice@openheaders.io' };
const JOHN = { userId: 'user-john', email: 'john.doe@openheaders.io' };

describe('the approver proof', () => {
  it('names the person for the record it was kept for, by the secret alone', () => {
    const proofs = createApproverProofs();
    const secret = proofs.keep('auth-1', ALICE);
    expect(secret).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(proofs.read('auth-1', secret)).toEqual(ALICE);
  });

  it('names nobody for another record, another secret, or none', () => {
    const proofs = createApproverProofs();
    const secret = proofs.keep('auth-1', ALICE);
    const other = proofs.keep('auth-2', JOHN);
    expect(proofs.read('auth-2', secret)).toBeNull();
    expect(proofs.read('auth-1', other)).toBeNull();
    expect(proofs.read('auth-1', 'not-the-secret')).toBeNull();
    expect(proofs.read('auth-1', '')).toBeNull();
    expect(proofs.read('auth-3', secret)).toBeNull();
  });

  it('a later sign-in for the same record replaces the earlier proof', () => {
    const proofs = createApproverProofs();
    const first = proofs.keep('auth-1', ALICE);
    const second = proofs.keep('auth-1', JOHN);
    expect(proofs.read('auth-1', first)).toBeNull();
    expect(proofs.read('auth-1', second)).toEqual(JOHN);
  });

  it('a decision spends it', () => {
    const proofs = createApproverProofs();
    const secret = proofs.keep('auth-1', ALICE);
    proofs.drop('auth-1');
    expect(proofs.read('auth-1', secret)).toBeNull();
  });

  it('forgets every proof whose record is no longer pending', () => {
    const proofs = createApproverProofs();
    const settled = proofs.keep('auth-1', ALICE);
    const waiting = proofs.keep('auth-2', JOHN);
    proofs.prune((id) => id === 'auth-2');
    expect(proofs.read('auth-1', settled)).toBeNull();
    expect(proofs.read('auth-2', waiting)).toEqual(JOHN);
  });
});
