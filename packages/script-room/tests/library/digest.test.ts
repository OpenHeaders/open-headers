/**
 * The room's digests, outside the engine: the platform's own hashing
 * and signing held to the published test vectors, one ask out at a
 * time for a room, and an ask read as a stranger's text — one that
 * cannot be read, or carries more than an ask may, fails before
 * anything is computed.
 */

import { describe, expect, it } from 'vitest';
import { digests } from '../../src/library/digest';
import { ASK_PARTS_BY, MOST_DIGEST_BYTES } from '../../src/library/digest-ask';

function base64(bytes: Uint8Array | string): string {
  return Buffer.from(bytes).toString('base64');
}

function askFor(...parts: string[]): string {
  return parts.join(ASK_PARTS_BY);
}

/** What an ask is answered, as the hexadecimal a test vector is published in. */
async function answeredHex(room: ReturnType<typeof digests>, ask: string): Promise<string> {
  return Buffer.from(await room(ask), 'base64').toString('hex');
}

const DIGESTS: Array<[hash: string, text: string, hex: string]> = [
  ['SHA-1', 'abc', 'a9993e364706816aba3e25717850c26c9cd0d89d'],
  ['SHA-256', 'abc', 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'],
  [
    'SHA-384',
    'abc',
    'cb00753f45a35e8bb5a03d699ac65007272c32ab0eded1631a8b605a43ff5bed8086072ba1e7cc2358baeca134c825a7',
  ],
  [
    'SHA-512',
    'abc',
    'ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f',
  ],
  ['SHA-1', '', 'da39a3ee5e6b4b0d3255bfef95601890afd80709'],
  ['SHA-256', '', 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'],
];

const TWENTY_BYTES = new Uint8Array(20).fill(0x0b);

const SIGNATURES: Array<[hash: string, key: Uint8Array | string, text: string, hex: string]> = [
  ['SHA-1', TWENTY_BYTES, 'Hi There', 'b617318655057264e28bc0b6fb378c8ef146be00'],
  ['SHA-1', 'Jefe', 'what do ya want for nothing?', 'effcdf6ae5eb2fa2d27416d5f184df9c259a7c79'],
  ['SHA-256', TWENTY_BYTES, 'Hi There', 'b0344c61d8db38535ca8afceaf0bf12b881dc200c9833da726e9376c2e32cff7'],
  [
    'SHA-256',
    'Jefe',
    'what do ya want for nothing?',
    '5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843',
  ],
  [
    'SHA-384',
    'Jefe',
    'what do ya want for nothing?',
    'af45d2e376484031617f78d2b58a6b1b9c7ef464f5a01b47e42ec3736322445e8e2240ca5e69e2c78b3239ecfab21649',
  ],
  [
    'SHA-512',
    'Jefe',
    'what do ya want for nothing?',
    '164b7a7bfcf819e2e395fbe73b56e0a387bd64222e831fd610270cd7ea2505549758bf75c05a994a6d034f65f8f0e6fdcaeab1a34d4a6b4b636e070a38bce737',
  ],
];

describe("the room's digests", () => {
  it.each(DIGESTS)('answer the published %s digest of %j', async (hash, text, hex) => {
    expect(await answeredHex(digests(), askFor(hash, base64(text)))).toBe(hex);
  });

  it.each(SIGNATURES)('answer the published HMAC %s signature by %j of %j', async (hash, key, text, hex) => {
    expect(await answeredHex(digests(), askFor(hash, base64(key), base64(text)))).toBe(hex);
  });

  it('answer later, and the next ask once the one before it was answered', async () => {
    const room = digests();
    const first = room(askFor('SHA-256', base64('abc')));
    expect(first).toBeInstanceOf(Promise);
    await first;
    expect(await answeredHex(room, askFor('SHA-256', base64('')))).toBe(DIGESTS[5]?.[2]);
  });
});

describe('an ask made while another is out', () => {
  it('fails at once, and nothing of it is kept: the one that was out is answered, and so is the next', async () => {
    const room = digests();
    const out = answeredHex(room, askFor('SHA-256', base64('abc')));
    for (let again = 0; again < 100; again += 1) {
      expect(() => room(askFor('SHA-1', base64('abc')))).toThrow();
    }
    expect(await out).toBe(DIGESTS[1]?.[2]);
    expect(await answeredHex(room, askFor('SHA-1', base64('abc')))).toBe(DIGESTS[0]?.[2]);
  });

  it('is taken by another room, which has an ask out of its own', async () => {
    const one = digests();
    const other = digests();
    const answers = await Promise.all([
      answeredHex(one, askFor('SHA-256', base64('abc'))),
      answeredHex(other, askFor('SHA-1', base64('abc'))),
    ]);
    expect(answers).toEqual([DIGESTS[1]?.[2], DIGESTS[0]?.[2]]);
  });

  it('is taken once the one before it failed on the platform', async () => {
    const room = digests();
    await expect(room(askFor('SHA-256', '', base64('signed with a key of no bytes')))).rejects.toThrow();
    expect(await answeredHex(room, askFor('SHA-256', base64('abc')))).toBe(DIGESTS[1]?.[2]);
  });
});

describe('an ask that cannot be read', () => {
  it.each([
    '',
    'SHA-256',
    'MD5,YWJj',
    'sha-256,YWJj',
    ' SHA-256,YWJj',
    'SHA-256,***',
    'SHA-256,YWJj,***',
    'SHA-256,***,YWJj',
    'SHA-256,YWJj,YWJj,YWJj',
    '{"hash":"SHA-256","data":"YWJj"}',
    ',,,',
    ASK_PARTS_BY.repeat(1_000_000),
  ])('fails %j at once, and the next ask is taken', async (ask) => {
    const room = digests();
    expect(() => room(ask)).toThrow();
    expect(await answeredHex(room, askFor('SHA-256', base64('abc')))).toBe(DIGESTS[1]?.[2]);
  });
});

describe('an ask of more bytes than a room reads in one', () => {
  const most = new Uint8Array(MOST_DIGEST_BYTES).fill(7);

  it('is answered at the most bytes, and fails at one more', async () => {
    const room = digests();
    const published = Buffer.from(await crypto.subtle.digest('SHA-256', most)).toString('hex');
    expect(await answeredHex(room, askFor('SHA-256', base64(most)))).toBe(published);

    const onePast = new Uint8Array(MOST_DIGEST_BYTES + 1);
    expect(() => room(askFor('SHA-256', base64(onePast)))).toThrow();
    expect(await answeredHex(room, askFor('SHA-256', base64('abc')))).toBe(DIGESTS[1]?.[2]);
  });

  it('counts a key and what it signs together', async () => {
    const room = digests();
    const key = most.subarray(0, 64);
    const fits = most.subarray(0, MOST_DIGEST_BYTES - 64);
    expect(await answeredHex(room, askFor('SHA-256', base64(key), base64(fits)))).toHaveLength(64);

    const onePast = most.subarray(0, MOST_DIGEST_BYTES - 63);
    expect(() => room(askFor('SHA-256', base64(key), base64(onePast)))).toThrow();
    expect(() => room(askFor('SHA-256', base64(most), base64(key.subarray(0, 1))))).toThrow();
  });
});
