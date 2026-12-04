/**
 * The room's digests — hashing, and signing with a key, by the
 * platform's own code, which an engine runs many times slower as
 * script. The library's `crypto.subtle` (`./inside/subtle`) asks here
 * with a hash's name and the bytes themselves (`./digest-ask`), and is
 * answered the digest's bytes, later: a platform computes one off its
 * caller's thread.
 *
 * Only bytes cross. A key is the bytes a script holds and is signed
 * with as they are: no written form of a key is read by the platform
 * here.
 *
 * ONE ask is out at a time for a room. No answer reaches an engine
 * while it runs, so a script can ask without ever waiting: an ask made
 * while another is out fails, and nothing of it is kept. The library
 * inside the engine keeps its asks in a row for that.
 *
 * An ask is a stranger's text, whoever wrote it. One that names no hash
 * a room computes, holds what is no base64, or carries more bytes than
 * an ask may (`MOST_DIGEST_BYTES`) fails, and a script that made it
 * reads the wall's one sentence.
 */

import type { HostFunction } from '../engine/text-wall';
import { base64ToBytes, bytesToBase64 } from './base64-bytes';
import { ASK_PARTS_BY, DIGEST_HASHES, type DigestHash, MOST_DIGEST_BYTES } from './digest-ask';

type Bytes = Uint8Array<ArrayBuffer>;

interface DigestAsk {
  hash: DigestHash;
  /** The key to sign with. An ask without one is for a plain digest. */
  key?: Bytes;
  data: Bytes;
}

/** How many parts the longest ask has: a hash's name, a key and what it signs. */
const MOST_PARTS = 3;

function isDigestHash(name: string | undefined): name is DigestHash {
  return DIGEST_HASHES.some((hash) => hash === name);
}

/** The ask `text` writes. Throws on one that cannot be read, and on one that carries more than an ask may. */
function askOf(text: string): DigestAsk {
  // Cut one part past the longest ask and no further: a text of marks alone is never laid out part by part.
  const [hash, first, second, ...more] = text.split(ASK_PARTS_BY, MOST_PARTS + 1);
  if (!isDigestHash(hash) || first === undefined || more.length > 0) {
    throw new Error('an ask for a digest that cannot be read');
  }
  const ask: DigestAsk =
    second === undefined
      ? { hash, data: base64ToBytes(first) }
      : { hash, key: base64ToBytes(first), data: base64ToBytes(second) };
  if ((ask.key?.length ?? 0) + ask.data.length > MOST_DIGEST_BYTES) {
    throw new Error('an ask for a digest of more bytes than a room reads in one');
  }
  return ask;
}

async function digestOf({ hash, key, data }: DigestAsk): Promise<ArrayBuffer> {
  if (key === undefined) return crypto.subtle.digest(hash, data);
  const signing = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash }, false, ['sign']);
  return crypto.subtle.sign('HMAC', signing, data);
}

/** The digests of one room: its function, which takes one ask at a time. */
export function digests(): HostFunction {
  let out = false;
  return (text) => {
    if (out) throw new Error('a digest was asked for while another is out');
    const ask = askOf(text);
    out = true;
    return digestOf(ask)
      .then((digest) => bytesToBase64(new Uint8Array(digest)))
      .finally(() => {
        out = false;
      });
  };
}
