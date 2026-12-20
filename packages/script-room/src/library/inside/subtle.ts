/**
 * `crypto.subtle` for an engine that has none — the part of it a script
 * is given in a room: SHA-1, SHA-256, SHA-384 and SHA-512 digests, and
 * HMAC keys that sign and verify, made of raw bytes or of random ones,
 * and read out as raw bytes. The hashing is the platform's own, asked
 * of the room (`./room-digest`); a key stays in the engine
 * (`./crypto-key`).
 *
 * Every other method, algorithm and written form of a key answers ONE
 * sentence ({@link NOT_AVAILABLE}), under the platform's name for what
 * it does not support. Within what is given, a script is held to what a
 * platform holds it to, under the platform's names for each failure,
 * and every method answers a promise, as a platform's does: what a
 * script handed in wrongly is that promise's failure and is never
 * thrown at the call.
 *
 * A signature is checked inside the engine: `verify` signs again and
 * compares.
 */

import { DIGEST_HASHES, type DigestHash } from '../digest-ask';
import { MOST_RANDOM_BYTES } from '../random-limit';
import { type CryptoKey, HMAC_USAGES, type HmacUsage, hmacKeyOf, keyOf } from './crypto-key';
import { digestOf } from './room-digest';
import { randomBytes } from './room-random';

/** All a script is told of any part of `crypto.subtle` a room does not give it. */
const NOT_AVAILABLE =
  'crypto.subtle gives a script SHA-1, SHA-256, SHA-384 and SHA-512 digests and HMAC keys of raw bytes here, and nothing else';

function notAvailable(): DOMException {
  return new DOMException(NOT_AVAILABLE, 'NotSupportedError');
}

function noBytes(): DOMException {
  return new DOMException('crypto.subtle: a key has one byte at the least', 'DataError');
}

/** How long a key is made when a script names no length: one block of its hash, in bits. */
const BLOCK_BITS: Readonly<Record<DigestHash, number>> = {
  'SHA-1': 512,
  'SHA-256': 512,
  'SHA-384': 1024,
  'SHA-512': 1024,
};

/** What `value` holds under `name`, when it is an object. */
function memberOf(value: unknown, name: string): unknown {
  return typeof value === 'object' && value !== null ? Reflect.get(value, name) : undefined;
}

/** The name an algorithm goes by as a script wrote it — a text, or an object's `name` — in capitals: a platform reads it in any case. */
function nameOf(algorithm: unknown): string {
  if (typeof algorithm !== 'object' || algorithm === null) return `${algorithm}`.toUpperCase();
  const name = memberOf(algorithm, 'name');
  if (name === undefined) throw new TypeError('crypto.subtle: an algorithm is a name, or an object with one');
  return `${name}`.toUpperCase();
}

function hashOf(algorithm: unknown): DigestHash {
  const name = nameOf(algorithm);
  const hash = DIGEST_HASHES.find((known) => known === name);
  if (hash === undefined) throw notAvailable();
  return hash;
}

/** Holds a script to HMAC, the one algorithm a room has keys for. */
function mustBeHmac(algorithm: unknown): void {
  if (nameOf(algorithm) !== 'HMAC') throw notAvailable();
}

/** A key's length in bits as a script wrote it. */
function bitsOf(length: unknown): number {
  const bits = Math.trunc(Number(length));
  if (!(bits >= 0 && bits <= 0xffffffff)) throw new TypeError("crypto.subtle: a key's length is a number of bits");
  return bits;
}

/** How many bytes hold a key of `bits`. */
function bytesFor(bits: number): number {
  return Math.ceil(bits / 8);
}

/** `bytes` as a key of `bits`: where the key ends inside its last byte, the rest of that byte is cleared, as on a platform. */
function cutToBits(bytes: Uint8Array<ArrayBuffer>, bits: number): Uint8Array<ArrayBuffer> {
  const kept = bits % 8;
  const last = bytes.length - 1;
  if (kept !== 0) bytes[last] = (bytes[last] ?? 0) & (0xff << (8 - kept));
  return bytes;
}

/** What a script asks of an HMAC key: its hash, and its length in bits when it names one. */
function hmacOf(algorithm: unknown): { hash: DigestHash; bits?: number } {
  mustBeHmac(algorithm);
  const hash = memberOf(algorithm, 'hash');
  if (hash === undefined) throw new TypeError('crypto.subtle: an HMAC key names its hash');
  const length = memberOf(algorithm, 'length');
  return length === undefined ? { hash: hashOf(hash) } : { hash: hashOf(hash), bits: bitsOf(length) };
}

function isList(value: unknown): value is Iterable<unknown> {
  return typeof value === 'object' && value !== null && Symbol.iterator in value;
}

/** What a script wants a key for, each use once and in a platform's order — none where it named none. */
function usagesNamed(asked: unknown): HmacUsage[] {
  if (!isList(asked)) throw new TypeError("crypto.subtle: a key's usages are a list");
  const named = Array.from(asked, (usage) => `${usage}`);
  if (named.some((usage) => !HMAC_USAGES.some((known) => known === usage))) {
    throw new DOMException(
      'crypto.subtle: an HMAC key signs and verifies, and is used for nothing else',
      'SyntaxError',
    );
  }
  return HMAC_USAGES.filter((usage) => named.includes(usage));
}

/** Holds a key to one use at the least. */
function mustHaveAUse(usages: readonly HmacUsage[]): void {
  if (usages.length === 0)
    throw new DOMException('crypto.subtle: a key is made for one use at the least', 'SyntaxError');
}

/** The bytes a script handed in, where they are: a buffer, or a view of one. */
function bytesOf(source: unknown): Uint8Array {
  if (ArrayBuffer.isView(source)) return new Uint8Array(source.buffer, source.byteOffset, source.byteLength);
  if (source instanceof ArrayBuffer) return new Uint8Array(source);
  throw new TypeError('crypto.subtle reads bytes from a buffer or a view of one');
}

/** Whether two rows of bytes are the same, every byte of both read whatever the others are. */
function sameBytes(one: Uint8Array, other: Uint8Array): boolean {
  if (one.length !== other.length) return false;
  let differing = 0;
  for (let at = 0; at < one.length; at += 1) differing |= (one[at] ?? 0) ^ (other[at] ?? 0);
  return differing === 0;
}

/** The signature of `data` by `key`, for a script that may put the key to `usage`. */
function signatureFor(
  usage: HmacUsage,
  algorithm: unknown,
  key: unknown,
  data: unknown,
): Promise<Uint8Array<ArrayBuffer>> {
  mustBeHmac(algorithm);
  const held = hmacKeyOf(key);
  if (!held.usages.includes(usage)) {
    throw new DOMException(`crypto.subtle: this key was not made to ${usage}`, 'InvalidAccessError');
  }
  return digestOf(held.hash, bytesOf(data), held.bytes);
}

async function digest(algorithm: unknown, data: unknown): Promise<ArrayBuffer> {
  return (await digestOf(hashOf(algorithm), bytesOf(data))).buffer;
}

async function importKey(
  format: unknown,
  keyData: unknown,
  algorithm: unknown,
  extractable: unknown,
  keyUsages: unknown,
): Promise<CryptoKey> {
  const { hash, bits } = hmacOf(algorithm);
  if (format !== 'raw') throw notAvailable();
  // A copy: the key is the bytes the script held at this call.
  const bytes = bytesOf(keyData).slice();
  const usages = usagesNamed(keyUsages);
  mustHaveAUse(usages);
  if (bytes.byteLength === 0) throw noBytes();
  const length = bits ?? bytes.byteLength * 8;
  if (bytesFor(length) !== bytes.byteLength) {
    throw new DOMException("crypto.subtle: the key's length is not the length of its bytes", 'DataError');
  }
  return keyOf({ hash, bytes: cutToBits(bytes, length), bits: length, extractable: Boolean(extractable), usages });
}

async function generateKey(algorithm: unknown, extractable: unknown, keyUsages: unknown): Promise<CryptoKey> {
  const { hash, bits = BLOCK_BITS[hash] } = hmacOf(algorithm);
  // A platform's order: a use it does not know, then a key of no length, then no use at all.
  const usages = usagesNamed(keyUsages);
  if (bits === 0) {
    throw new DOMException('crypto.subtle.generateKey makes a key of one bit at the least', 'OperationError');
  }
  mustHaveAUse(usages);
  const count = bytesFor(bits);
  if (count > MOST_RANDOM_BYTES) {
    throw new DOMException(
      `crypto.subtle.generateKey makes a key of ${MOST_RANDOM_BYTES} bytes at the most here`,
      'OperationError',
    );
  }
  return keyOf({ hash, bytes: cutToBits(randomBytes(count), bits), bits, extractable: Boolean(extractable), usages });
}

async function exportKey(format: unknown, key: unknown): Promise<ArrayBuffer> {
  const held = hmacKeyOf(key);
  if (format !== 'raw') throw notAvailable();
  if (!held.extractable) {
    throw new DOMException('crypto.subtle: this key was made not to be read out', 'InvalidAccessError');
  }
  return held.bytes.slice().buffer;
}

async function sign(algorithm: unknown, key: unknown, data: unknown): Promise<ArrayBuffer> {
  return (await signatureFor('sign', algorithm, key, data)).buffer;
}

async function verify(algorithm: unknown, key: unknown, signature: unknown, data: unknown): Promise<boolean> {
  // A copy: the signature is checked later, against the bytes the script held at this call.
  const given = bytesOf(signature).slice();
  return sameBytes(await signatureFor('verify', algorithm, key, data), given);
}

async function notGiven(): Promise<never> {
  throw notAvailable();
}

export const subtle = {
  digest,
  importKey,
  exportKey,
  generateKey,
  sign,
  verify,
  encrypt: notGiven,
  decrypt: notGiven,
  deriveBits: notGiven,
  deriveKey: notGiven,
};
