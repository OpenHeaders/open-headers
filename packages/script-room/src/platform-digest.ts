/**
 * The platform's hashing as a room's thread reaches it — one digest, or
 * one signature with a key, of the bytes handed in, computed by the
 * platform's own code and by none of this unit's.
 *
 * A thread of a node host has the platform's `crypto.subtle` and asks
 * it where it stands ({@link digestOnThisThread}). A room's worker in a
 * browser has none: it is started from a blob inside a sandboxed frame,
 * which a browser counts as no secure context, and `crypto.subtle` is
 * given to a secure context alone. The frame's own page has it, and
 * hashes for the workers it started (`./browser/worker-digests`).
 *
 * No engine, no runner and no library is behind this module: a frame's
 * page bundles it.
 */

import type { DigestHash } from './library/digest-ask';

type Bytes = Uint8Array<ArrayBuffer>;

/** One digest for the platform to compute. */
export interface PlatformDigestAsk {
  hash: DigestHash;
  /** The key to sign with. An ask without one is for a plain digest. */
  key?: Bytes;
  data: Bytes;
}

/** The platform's hashing: the digest's bytes, or the signature's, later. */
export type PlatformDigest = (ask: PlatformDigestAsk) => Promise<ArrayBuffer>;

/** By the `crypto.subtle` of the thread this is called on. */
export const digestOnThisThread: PlatformDigest = async ({ hash, key, data }) => {
  if (key === undefined) return crypto.subtle.digest(hash, data);
  const signing = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash }, false, ['sign']);
  return crypto.subtle.sign('HMAC', signing, data);
};
