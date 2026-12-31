/**
 * Who stands at a browser, for ONE pending authorization.
 *
 * The server-rendered consent page holds no session, so a person who
 * proves who they are at the identity provider has nothing to carry
 * that proof back with. This table is that carrier: the provider's
 * answer is kept here for the one record it was given for, and the
 * browser holds the secret in an HttpOnly cookie. The proof names the
 * person and NOTHING ELSE — the record stays pending until that person
 * presses Approve on the page, and the decision route reads the proof
 * there the way it reads a session bearer or a typed password.
 *
 * In memory and bound to its record: one proof a record (a later
 * sign-in for the same record replaces the earlier), spent by a
 * decision, forgotten once the record is no longer pending. Only the
 * secret's hash is stored.
 */

import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import type { ServerCookieName } from '../../host-runtime/http-cookie';

export const APPROVER_COOKIE: ServerCookieName = {
  secure: '__Host-oh-approver',
  insecure: 'oh-approver',
};

/** The person a provider sign-in proved. */
export interface Approver {
  readonly userId: string;
  readonly email: string;
}

export interface ApproverProofs {
  /** Keep who signed in for this record; answers the secret the browser's cookie carries, surfaced once. */
  keep(authorizationId: string, approver: Approver): string;
  /** The person the presented secret proves for THIS record; null for any other record, secret or none. */
  read(authorizationId: string, secret: string): Approver | null;
  /** Spend the record's proof — a decision was made. */
  drop(authorizationId: string): void;
  /** Forget every proof whose record is no longer pending. */
  prune(isPending: (authorizationId: string) => boolean): void;
}

interface KeptProof {
  readonly secretHash: Buffer;
  readonly approver: Approver;
}

function hashOf(secret: string): Buffer {
  return createHash('sha256').update(secret).digest();
}

export function createApproverProofs(): ApproverProofs {
  const proofs = new Map<string, KeptProof>();
  return {
    keep(authorizationId, approver) {
      const secret = randomBytes(32).toString('base64url');
      proofs.set(authorizationId, { secretHash: hashOf(secret), approver });
      return secret;
    },
    read(authorizationId, secret) {
      const kept = proofs.get(authorizationId);
      if (kept === undefined || secret === '') return null;
      return timingSafeEqual(hashOf(secret), kept.secretHash) ? kept.approver : null;
    },
    drop(authorizationId) {
      proofs.delete(authorizationId);
    },
    prune(isPending) {
      for (const authorizationId of proofs.keys()) {
        if (!isPending(authorizationId)) proofs.delete(authorizationId);
      }
    },
  };
}
