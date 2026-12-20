/**
 * A key as `crypto.subtle` hands one to a script — an object that says
 * what a platform's says of a key (its type, its algorithm, what it may
 * be used for, whether its bytes may be read out) and holds none of it.
 * What the key is, its bytes among it, is kept beside the object, out
 * of a script's reach: nothing a script writes on the object or on what
 * the object says changes what the key signs with or may do.
 *
 * One kind of key is made here: a secret one, of raw bytes, for HMAC.
 * It never leaves the engine as a key — what crosses the wall is bytes
 * to sign with (`./room-digest`).
 */

import type { DigestHash } from '../digest-ask';

/** What an HMAC key may be used for, in the order a platform lists them. */
export const HMAC_USAGES = ['sign', 'verify'] as const;

export type HmacUsage = (typeof HMAC_USAGES)[number];

/** What an HMAC key is. */
export interface HmacKey {
  hash: DigestHash;
  bytes: Uint8Array<ArrayBuffer>;
  /** Its length in bits: all of its bytes, or fewer where it ends inside the last one. */
  bits: number;
  /** Whether a script may read the bytes out again. */
  extractable: boolean;
  usages: readonly HmacUsage[];
}

interface Held {
  key: HmacKey;
  /** What the object says its algorithm and its usages are: one object each for the key's life, as on a platform. */
  algorithm: { name: 'HMAC'; hash: { name: DigestHash }; length: number };
  usages: HmacUsage[];
}

const held = new WeakMap<object, Held>();

function heldBy(key: unknown): Held {
  const found = typeof key === 'object' && key !== null ? held.get(key) : undefined;
  if (found === undefined) throw new TypeError('this is no CryptoKey');
  return found;
}

export class CryptoKey {
  get type(): 'secret' {
    heldBy(this);
    return 'secret';
  }

  get extractable(): boolean {
    return heldBy(this).key.extractable;
  }

  get algorithm(): Held['algorithm'] {
    return heldBy(this).algorithm;
  }

  get usages(): string[] {
    return heldBy(this).usages;
  }
}

// The bundle shortens the class's own name; a script that asks a key what it is reads the platform's.
Object.defineProperty(CryptoKey, 'name', { value: 'CryptoKey', configurable: true });

/** The object a script holds for `key`. */
export function keyOf(key: HmacKey): CryptoKey {
  const made = new CryptoKey();
  held.set(made, {
    key,
    algorithm: { name: 'HMAC', hash: { name: key.hash }, length: key.bits },
    usages: [...key.usages],
  });
  return made;
}

/** The key `object` stands for. Fails on anything this module did not hand out. */
export function hmacKeyOf(object: unknown): HmacKey {
  return heldBy(object).key;
}
