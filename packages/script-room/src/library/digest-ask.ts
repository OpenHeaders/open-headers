/**
 * A digest as it crosses the room's wall — what the library's
 * `crypto.subtle` asks of the room's digests (`./digest`). Both sides of
 * the wall are bundled from this module, so it holds names, one mark
 * and one number, and nothing that reads or computes.
 *
 * An ask is one text with nothing written around it, since the bytes
 * are nearly all of it and are a text already (`./base64-bytes` outside
 * the engine, `./inside/engine-base64` inside it): the hash's name,
 * then the bytes to digest; or, for a signature, the
 * hash's name, the key's bytes, then the bytes to sign. One
 * {@link ASK_PARTS_BY} stands between two parts. The answer is the
 * digest's bytes, or the signature's, as base64.
 */

/** The hashes a room computes, by the names a platform knows them under. */
export const DIGEST_HASHES = ['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'] as const;

export type DigestHash = (typeof DIGEST_HASHES)[number];

/** What stands between two parts of an ask: a character neither a hash's name nor base64 holds. */
export const ASK_PARTS_BY = ',';

/**
 * The most bytes one ask carries, a key and what it signs together.
 * Measured: 3 MiB of bytes is all one text across the wall holds, and
 * bytes are written as that text inside the engine, where the bytes,
 * their text and the ask stand beside each other for a moment — at
 * 2 MiB a room of 32 MB holds them.
 */
export const MOST_DIGEST_BYTES = 2 * 1024 * 1024;
