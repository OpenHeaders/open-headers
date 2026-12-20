/**
 * `crypto.subtle` as a script finds it, the whole road, against the
 * platform's own: each snippet runs once in a room a host would open,
 * in the built engine, and once on the platform, and must say the same
 * — digests, HMAC keys made, signed with, checked and read out, and
 * each failure under the platform's name for it. What a room does not
 * give, and where it holds a script to a number of its own, is said in
 * sentences of ours and held here by them.
 */

import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { MOST_DIGEST_BYTES } from '../../src/library/digest-ask';
import { MOST_RANDOM_BYTES } from '../../src/library/random-limit';
import type { RoomLimits } from '../../src/limits';
import { runOneShot } from '../../src/one-shot-run';
import { sessionRuns } from '../../src/session-runs';
import { logged, makeHook, makeOneShot, notingRunHost, SESSION_ID } from '../runs';

/** All a script is told of any part of `crypto.subtle` a room does not give it. */
const NOT_AVAILABLE =
  'crypto.subtle gives a script SHA-1, SHA-256, SHA-384 and SHA-512 digests and HMAC keys of raw bytes here, and nothing else';

/** What every snippet may use, on both sides. */
const SHARED = `
  const hex = (buffer) => Array.from(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, '0')).join('');
  const utf8 = (text) => new TextEncoder().encode(text);
  const hmac = (hash, more) => ({ name: 'HMAC', hash, ...more });
  const imported = (text, hash, usages = ['sign', 'verify'], extractable = true) =>
    crypto.subtle.importKey('raw', utf8(text), hmac(hash), extractable, usages);
  const came = async (make) => {
    let promise;
    try { promise = make(); } catch { return 'thrown at the call'; }
    try { await promise; return 'answered'; } catch (failure) { return failure.name; }
  };`;

/** What a snippet says in a room: a line for every `log`, and for what it threw. */
async function saidInARoom(body: string, narrowing: Partial<RoomLimits> = {}): Promise<string[]> {
  const noting = notingRunHost(narrowing);
  const result = await runOneShot(
    makeOneShot(
      `const log = (...values) => console.log(JSON.stringify(values));
       ${SHARED}
       try { ${body} } catch (failure) { console.log('threw ' + failure.name + ': ' + failure.message); }`,
    ),
    noting.host,
  );
  expect(noting.faults).toEqual([]);
  expect(noting.asked).toEqual([]);
  expect(result.succeeded).toBe(true);
  return logged(result);
}

/** The platform's maker of functions that wait. */
const AsyncFunction: FunctionConstructor = Object.getPrototypeOf(async () => {}).constructor;

/** What the same snippet says on the platform. */
async function saidOnThePlatform(body: string): Promise<string[]> {
  const lines: string[] = [];
  const log = (...values: unknown[]): void => {
    lines.push(JSON.stringify(values));
  };
  try {
    await Reflect.apply(new AsyncFunction('log', `${SHARED}\n${body}`), undefined, [log]);
  } catch (failure) {
    lines.push(failure instanceof Error ? `threw ${failure.name}: ${failure.message}` : 'threw no error');
  }
  return lines;
}

const HASHES = `['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512']`;

const SNIPPETS: Array<[name: string, body: string]> = [
  [
    'digests a text under each hash, named in any case or by an object',
    `for (const hash of ['SHA-1', 'sha-256', { name: 'SHA-384' }, { name: 'sha-512' }, 'Sha-1']) {
       const digest = await crypto.subtle.digest(hash, utf8('abc'));
       log(digest instanceof ArrayBuffer, digest.byteLength, hex(digest));
       log(hex(await crypto.subtle.digest(hash, new Uint8Array(0))));
     }`,
  ],
  [
    'digests the bytes of a buffer and of a view of any kind, the view’s own and none beside them',
    `const whole = utf8('--John Doe--');
     const sources = [
       whole.buffer,
       whole.subarray(2, 10),
       new DataView(whole.buffer, 2, 8),
       new Uint16Array(whole.buffer, 2, 4),
       new Uint8Array(1000).fill(7),
       new Float64Array([1.5, -2]),
     ];
     for (const source of sources) log(hex(await crypto.subtle.digest('SHA-256', source)));`,
  ],
  [
    'digests many asked for at once, each answered its own',
    `const digests = await Promise.all(
       Array.from({ length: 200 }, (_, n) => crypto.subtle.digest(n % 2 ? 'SHA-256' : 'SHA-1', utf8('ask ' + n))),
     );
     log(digests.length, new Set(digests.map(hex)).size, hex(digests[0]), hex(digests[199]));`,
  ],
  [
    'digests the bytes it was handed at the call, whatever is written on them after',
    `const data = utf8('abc');
     const digest = crypto.subtle.digest('SHA-256', data);
     data.fill(0);
     log(hex(await digest));`,
  ],
  [
    'signs with a key of raw bytes under each hash, and checks a signature',
    `for (const hash of ${HASHES}) {
       const key = await imported('Jefe', hash);
       const data = utf8('what do ya want for nothing?');
       const signature = await crypto.subtle.sign('HMAC', key, data);
       log(signature instanceof ArrayBuffer, hex(signature));
       const changed = new Uint8Array(signature); changed[changed.length - 1] ^= 1;
       log(
         await crypto.subtle.verify({ name: 'hmac' }, key, signature, data),
         await crypto.subtle.verify('HMAC', key, new Uint8Array(signature), data),
         await crypto.subtle.verify('HMAC', key, changed, data),
         await crypto.subtle.verify('HMAC', key, signature.slice(1), data),
         await crypto.subtle.verify('HMAC', key, new Uint8Array(0), data),
         await crypto.subtle.verify('HMAC', key, signature, utf8('what do ya want for nothing')),
         await crypto.subtle.verify('HMAC', await imported('jefe', hash), signature, data),
       );
     }`,
  ],
  [
    'signs with a key longer than its hash’s block, and one of a single byte',
    `log(hex(await crypto.subtle.sign('HMAC', await crypto.subtle.importKey('raw', new Uint8Array(131).fill(0xaa), hmac('SHA-256'), false, ['sign']), utf8('Test Using Larger Than Block-Size Key - Hash Key First'))));
     log(hex(await crypto.subtle.sign('HMAC', await crypto.subtle.importKey('raw', new Uint8Array(1), hmac('SHA-512'), false, ['sign']), new Uint8Array(0))));`,
  ],
  [
    'signs and checks many at once, in any order',
    `const key = await imported('a key of John Doe’s', 'SHA-256');
     const signatures = await Promise.all(Array.from({ length: 50 }, (_, n) => crypto.subtle.sign('HMAC', key, utf8('message ' + n))));
     const checks = await Promise.all(signatures.map((signature, n) => crypto.subtle.verify('HMAC', key, signature, utf8('message ' + (n % 49)))));
     log(new Set(signatures.map(hex)).size, checks.filter(Boolean).length, checks[49]);`,
  ],
  [
    'says of a key what a platform says',
    `for (const [hash, usages, extractable] of [['SHA-256', ['sign', 'verify'], true], [{ name: 'sha-1' }, ['verify'], false], ['SHA-512', ['sign'], 1]]) {
       const key = await crypto.subtle.importKey('raw', utf8('John Doe'), hmac(hash), extractable, usages);
       log(key.type, key.extractable, key.algorithm.name, key.algorithm.hash.name, key.algorithm.length, key.usages);
       log(key.algorithm === key.algorithm, key.usages === key.usages, JSON.stringify(key), Object.keys(key), key.constructor.name);
     }`,
  ],
  [
    'takes a key’s length when it is the length of its bytes',
    `const key = await crypto.subtle.importKey('raw', utf8('John Doe'), hmac('SHA-256', { length: 64 }), true, ['sign']);
     log(key.algorithm.length, hex(await crypto.subtle.exportKey('raw', key)));`,
  ],
  [
    'makes a key of the bytes it was handed at the call, and reads a copy of them out',
    `const bytes = utf8('Jefe');
     const making = crypto.subtle.importKey('raw', bytes, hmac('SHA-256'), true, ['sign']);
     bytes.fill(0);
     const key = await making;
     const out = await crypto.subtle.exportKey('raw', key);
     log(out instanceof ArrayBuffer, hex(out));
     new Uint8Array(out).fill(0);
     log(hex(await crypto.subtle.exportKey('raw', key)));
     log(hex(await crypto.subtle.sign('HMAC', key, utf8('what do ya want for nothing?'))));`,
  ],
  [
    'makes a key of random bytes, as long as a block of its hash or as long as asked',
    `for (const hash of ${HASHES}) {
       const key = await crypto.subtle.generateKey(hmac(hash), true, ['sign', 'verify']);
       const bytes = await crypto.subtle.exportKey('raw', key);
       log(key.type, key.extractable, key.algorithm.name, key.algorithm.hash.name, key.algorithm.length, key.usages, bytes.byteLength);
       const signature = await crypto.subtle.sign('HMAC', key, utf8('signed'));
       log(await crypto.subtle.verify('HMAC', key, signature, utf8('signed')));
     }
     const made = await Promise.all([256, 8, 4096].map((length) => crypto.subtle.generateKey(hmac('SHA-256', { length }), true, ['sign'])));
     const read = await Promise.all(made.map((key) => crypto.subtle.exportKey('raw', key)));
     log(made.map((key) => key.algorithm.length), read.map((bytes) => bytes.byteLength));
     const [one, other] = await Promise.all([1, 2].map(() => crypto.subtle.generateKey(hmac('SHA-256'), true, ['sign'])));
     log(hex(await crypto.subtle.exportKey('raw', one)) !== hex(await crypto.subtle.exportKey('raw', other)));`,
  ],
  [
    'makes a key that ends inside its last byte, the rest of that byte cleared',
    `const cut = await crypto.subtle.importKey('raw', utf8('John Doe'), hmac('SHA-256', { length: 60 }), true, ['sign', 'verify']);
     const whole = await crypto.subtle.importKey('raw', utf8('John Do\`'), hmac('SHA-256'), true, ['sign']);
     log(cut.algorithm.length, hex(await crypto.subtle.exportKey('raw', cut)), hex(await crypto.subtle.exportKey('raw', whole)));
     const signature = await crypto.subtle.sign('HMAC', cut, utf8('signed'));
     log(hex(signature) === hex(await crypto.subtle.sign('HMAC', whole, utf8('signed'))), await crypto.subtle.verify('HMAC', cut, signature, utf8('signed')));
     for (const length of [100, 1, 9, 513]) {
       const key = await crypto.subtle.generateKey(hmac('SHA-256', { length }), true, ['sign']);
       const bytes = new Uint8Array(await crypto.subtle.exportKey('raw', key));
       log(key.algorithm.length, bytes.length, bytes[bytes.length - 1] & (0xff >> (length % 8)));
     }`,
  ],
  [
    'fails a digest of what is no bytes or under no hash, by the promise it answers',
    `log(await came(() => crypto.subtle.digest('SHA-256', 'abc')));
     log(await came(() => crypto.subtle.digest('SHA-256', [1, 2, 3])));
     log(await came(() => crypto.subtle.digest('SHA-256', undefined)));
     log(await came(() => crypto.subtle.digest('MD5', utf8('abc'))));
     log(await came(() => crypto.subtle.digest(7, utf8('abc'))));
     log(await came(() => crypto.subtle.digest(null, utf8('abc'))));
     log(await came(() => crypto.subtle.digest({}, utf8('abc'))));`,
  ],
  [
    'fails a key made wrongly, under the platform’s name for each failure',
    `const key = utf8('John Doe');
     log(await came(() => crypto.subtle.importKey('raw', key, hmac('SHA-256'), true, [])));
     log(await came(() => crypto.subtle.importKey('raw', key, hmac('SHA-256'), true, ['encrypt'])));
     log(await came(() => crypto.subtle.importKey('raw', key, hmac('SHA-256'), true, ['sign', 'deriveKey'])));
     log(await came(() => crypto.subtle.importKey('raw', key, hmac('SHA-256'), true, 'sign')));
     log(await came(() => crypto.subtle.importKey('raw', key, hmac('SHA-256'), true)));
     log(await came(() => crypto.subtle.importKey('raw', new Uint8Array(0), hmac('SHA-256'), true, ['sign'])));
     log(await came(() => crypto.subtle.importKey('raw', 'John Doe', hmac('SHA-256'), true, ['sign'])));
     log(await came(() => crypto.subtle.importKey('raw', key, { name: 'HMAC' }, true, ['sign'])));
     log(await came(() => crypto.subtle.importKey('raw', key, 'HMAC', true, ['sign'])));
     log(await came(() => crypto.subtle.importKey('raw', key, hmac('MD5'), true, ['sign'])));
     log(await came(() => crypto.subtle.importKey('raw', key, hmac('SHA-256', { length: 56 }), true, ['sign'])));
     log(await came(() => crypto.subtle.importKey('raw', key, hmac('SHA-256', { length: 72 }), true, ['sign'])));
     log(await came(() => crypto.subtle.importKey('raw', key, hmac('SHA-256', { length: 60 }), true, ['sign'])));
     log(await came(() => crypto.subtle.generateKey(hmac('SHA-256'), true, [])));
     log(await came(() => crypto.subtle.generateKey(hmac('SHA-256'), true, ['encrypt'])));
     log(await came(() => crypto.subtle.generateKey(hmac('SHA-256', { length: 0 }), true, ['sign'])));
     log(await came(() => crypto.subtle.generateKey(hmac('SHA-256', { length: 0 }), true, [])));
     log(await came(() => crypto.subtle.generateKey(hmac('SHA-256', { length: 100 }), true, ['sign'])));
     log(await came(() => crypto.subtle.generateKey(hmac('SHA-256', { length: -8 }), true, ['sign'])));
     log(await came(() => crypto.subtle.generateKey(hmac('SHA-256', { length: 'long' }), true, ['sign'])));
     log(await came(() => crypto.subtle.generateKey({ name: 'HMAC' }, true, ['sign'])));`,
  ],
  [
    'fails a key put to a use it was not made for, and what is no key',
    `const signs = await imported('John Doe', 'SHA-256', ['sign']);
     const verifies = await imported('John Doe', 'SHA-256', ['verify']);
     log(await came(() => crypto.subtle.sign('HMAC', verifies, utf8('abc'))));
     log(await came(() => crypto.subtle.verify('HMAC', signs, new Uint8Array(32), utf8('abc'))));
     log(await came(() => crypto.subtle.sign('HMAC', signs, 'abc')));
     log(await came(() => crypto.subtle.verify('HMAC', verifies, 'a signature', utf8('abc'))));
     for (const none of [{ type: 'secret', algorithm: { name: 'HMAC' }, usages: ['sign'] }, null, undefined, 'a key']) {
       log(await came(() => crypto.subtle.sign('HMAC', none, utf8('abc'))), await came(() => crypto.subtle.exportKey('raw', none)));
     }`,
  ],
];

describe("the library's crypto.subtle", () => {
  it.each(SNIPPETS)('says what the platform says when it %s', async (_name, body) => {
    const platform = await saidOnThePlatform(body);
    expect(platform.length).toBeGreaterThan(0);
    expect(platform.join('\n')).not.toContain('threw ');
    expect(await saidInARoom(body)).toEqual(platform);
  });

  it('works taken off `crypto`, each function by itself', async () => {
    const body = `const { digest, importKey, sign, verify } = crypto.subtle;
      const key = await importKey('raw', utf8('Jefe'), hmac('SHA-256'), false, ['sign', 'verify']);
      const signature = await sign('HMAC', key, utf8('abc'));
      log(hex(await digest('SHA-1', utf8('abc'))), await verify('HMAC', key, signature, utf8('abc')));`;
    expect(await saidInARoom(body)).toEqual([JSON.stringify(['a9993e364706816aba3e25717850c26c9cd0d89d', true])]);
  });
});

/** How a promise of the room's failed: whether it is the platform's kind of error, its name and its sentence. */
const FAILURE = `const failure = async (make) => {
  try { await make(); return ['answered']; }
  catch (failed) { return [failed instanceof DOMException, failed.name, failed.message]; }
};`;

describe('what a room does not give of crypto.subtle', () => {
  it.each([
    ['encrypting', `crypto.subtle.encrypt({ name: 'AES-GCM', iv: new Uint8Array(12) }, key, utf8('abc'))`],
    ['decrypting', `crypto.subtle.decrypt({ name: 'AES-GCM', iv: new Uint8Array(12) }, key, utf8('abc'))`],
    [
      'deriving bits',
      `crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: utf8('s'), iterations: 1 }, key, 256)`,
    ],
    [
      'deriving a key',
      `crypto.subtle.deriveKey({ name: 'HKDF' }, key, { name: 'AES-GCM', length: 256 }, false, ['encrypt'])`,
    ],
    ['a digest under another hash', `crypto.subtle.digest('MD5', utf8('abc'))`],
    ['a key of another algorithm', `crypto.subtle.importKey('raw', new Uint8Array(32), 'AES-GCM', false, ['encrypt'])`],
    [
      'a key written as JSON',
      `crypto.subtle.importKey('jwk', { kty: 'oct', k: 'Sm9obiBEb2U', alg: 'HS256' }, hmac('SHA-256'), false, ['sign'])`,
    ],
    [
      'a key written as a private key',
      `crypto.subtle.importKey('pkcs8', new Uint8Array(64), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign'])`,
    ],
    ['a pair of keys', `crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign', 'verify'])`],
    ['a key for encrypting', `crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt'])`],
    ['signing under another algorithm', `crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, utf8('abc'))`],
    [
      'checking under another algorithm',
      `crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, new Uint8Array(32), utf8('abc'))`,
    ],
    ['a key read out as JSON', `crypto.subtle.exportKey('jwk', key)`],
  ])('answers its one sentence for %s', async (_name, call) => {
    const lines = await saidInARoom(
      `${FAILURE}
       const key = await imported('John Doe', 'SHA-256');
       log(...await failure(() => ${call}));
       log(hex(await crypto.subtle.digest('SHA-1', utf8('abc'))));`,
    );
    expect(lines).toEqual([
      JSON.stringify([true, 'NotSupportedError', NOT_AVAILABLE]),
      '["a9993e364706816aba3e25717850c26c9cd0d89d"]',
    ]);
  });

  it('gives the ten methods the script editor declares, and no other', async () => {
    const lines = await saidInARoom(`log(...Object.keys(crypto.subtle).sort());`);
    expect(lines).toEqual([
      JSON.stringify([
        'decrypt',
        'deriveBits',
        'deriveKey',
        'digest',
        'encrypt',
        'exportKey',
        'generateKey',
        'importKey',
        'sign',
        'verify',
      ]),
    ]);
  });
});

describe('a key in a room', () => {
  it('says its usages once each, in a platform’s order, however a script listed them', async () => {
    const lines = await saidInARoom(
      `log((await imported('John Doe', 'SHA-256', ['verify', 'sign', 'verify'])).usages);
       log((await imported('John Doe', 'SHA-256', new Set(['verify']))).usages);`,
    );
    expect(lines).toEqual(['[["sign","verify"]]', '[["verify"]]']);
  });

  it('made not to be read out is not, under the platform’s name for it', async () => {
    const lines = await saidInARoom(
      `${FAILURE}
       const key = await imported('John Doe', 'SHA-256', ['sign'], false);
       log(...await failure(() => crypto.subtle.exportKey('raw', key)));`,
    );
    expect(lines).toEqual([
      JSON.stringify([true, 'InvalidAccessError', 'crypto.subtle: this key was made not to be read out']),
    ]);
  });

  it('is what it was made as, whatever a script writes on it or on what it says', async () => {
    const lines = await saidInARoom(
      `${FAILURE}
       const key = await imported('Jefe', 'SHA-256', ['verify'], false);
       key.usages.push('sign');
       key.algorithm.hash.name = 'SHA-1';
       Object.defineProperty(key, 'usages', { value: ['sign', 'verify'] });
       Object.defineProperty(key, 'extractable', { value: true });
       log((await failure(() => crypto.subtle.sign('HMAC', key, utf8('abc'))))[1]);
       log((await failure(() => crypto.subtle.exportKey('raw', key)))[1]);
       const signer = await imported('Jefe', 'SHA-256', ['sign']);
       signer.algorithm.hash.name = 'SHA-1';
       log(hex(await crypto.subtle.sign('HMAC', signer, utf8('what do ya want for nothing?'))));`,
    );
    expect(lines).toEqual([
      '["InvalidAccessError"]',
      '["InvalidAccessError"]',
      '["5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843"]',
    ]);
  });

  it('cannot be made by a script: an object of a key’s kind that no method handed out is no key', async () => {
    const lines = await saidInARoom(
      `${FAILURE}
       const key = await imported('John Doe', 'SHA-256');
       for (const forged of [new key.constructor(), Object.create(Object.getPrototypeOf(key))]) {
         log(...await failure(() => crypto.subtle.sign('HMAC', forged, utf8('abc'))));
         log(...await failure(() => crypto.subtle.exportKey('raw', forged)));
         log(...await failure(async () => forged.usages));
       }`,
    );
    expect(lines).toEqual(
      Array.from({ length: 6 }, () => JSON.stringify([false, 'TypeError', 'this is no CryptoKey'])),
    );
  });
});

describe('the most a room reads in one call of crypto.subtle', () => {
  const tooMuch = `crypto.subtle reads ${MOST_DIGEST_BYTES} bytes at the most in one call here, a key and its data together`;

  it('is digested in a room of 32 MB, and one byte more fails in a sentence of its own', async () => {
    const lines = await saidInARoom(
      `${FAILURE}
       log(hex(await crypto.subtle.digest('SHA-256', new Uint8Array(${MOST_DIGEST_BYTES}).fill(7))));
       log(...await failure(() => crypto.subtle.digest('SHA-256', new Uint8Array(${MOST_DIGEST_BYTES} + 1))));
       log(hex(await crypto.subtle.digest('SHA-1', utf8('abc'))));`,
    );
    const published = createHash('sha256').update(new Uint8Array(MOST_DIGEST_BYTES).fill(7)).digest('hex');
    expect(lines).toEqual([
      JSON.stringify([published]),
      JSON.stringify([true, 'OperationError', tooMuch]),
      '["a9993e364706816aba3e25717850c26c9cd0d89d"]',
    ]);
  });

  it('counts a key and what it signs together', async () => {
    const lines = await saidInARoom(
      `${FAILURE}
       const key = await crypto.subtle.importKey('raw', new Uint8Array(64).fill(1), hmac('SHA-256'), false, ['sign', 'verify']);
       log((await crypto.subtle.sign('HMAC', key, new Uint8Array(${MOST_DIGEST_BYTES} - 64))).byteLength);
       log(...await failure(() => crypto.subtle.sign('HMAC', key, new Uint8Array(${MOST_DIGEST_BYTES} - 63))));
       log(...await failure(() => crypto.subtle.verify('HMAC', key, new Uint8Array(32), new Uint8Array(${MOST_DIGEST_BYTES} - 63))));`,
    );
    expect(lines).toEqual([
      '[32]',
      JSON.stringify([true, 'OperationError', tooMuch]),
      JSON.stringify([true, 'OperationError', tooMuch]),
    ]);
  });

  it('makes a key of as many random bytes as one ask of the room gives, and fails a longer one in a sentence of its own', async () => {
    const lines = await saidInARoom(
      `${FAILURE}
       const key = await crypto.subtle.generateKey(hmac('SHA-256', { length: ${MOST_RANDOM_BYTES * 8} }), true, ['sign']);
       log((await crypto.subtle.exportKey('raw', key)).byteLength);
       log(...await failure(() => crypto.subtle.generateKey(hmac('SHA-256', { length: ${MOST_RANDOM_BYTES * 8 + 8} }), true, ['sign'])));`,
    );
    expect(lines).toEqual([
      `[${MOST_RANDOM_BYTES}]`,
      JSON.stringify([
        true,
        'OperationError',
        `crypto.subtle.generateKey makes a key of ${MOST_RANDOM_BYTES} bytes at the most here`,
      ]),
    ]);
  });
});

describe('a script that digests and signs', () => {
  it("is not counted among the run's calls to its host", async () => {
    const lines = await saidInARoom(
      `const key = await imported('John Doe', 'SHA-256');
       for (let round = 0; round < 50; round += 1) {
         await crypto.subtle.digest('SHA-256', utf8('round ' + round));
         await crypto.subtle.sign('HMAC', key, utf8('round ' + round));
       }
       log('ran');`,
      { hostCalls: 1 },
    );
    expect(lines).toEqual(['["ran"]']);
  });

  it('in each hook of a live session, keeps a key it made in an earlier one', async () => {
    const runs = sessionRuns(notingRunHost().host);
    const hook = (source: string) => runs.run(makeHook(`${SHARED}\n${source}`));
    const first = await hook(
      `globalThis.kept = await imported('Jefe', 'SHA-256');
       console.log(hex(await crypto.subtle.digest('SHA-1', utf8('abc'))));`,
    );
    const second = await hook(
      `console.log(hex(await crypto.subtle.sign('HMAC', globalThis.kept, utf8('what do ya want for nothing?'))));`,
    );
    runs.end(SESSION_ID);
    expect(logged(first)).toEqual(['a9993e364706816aba3e25717850c26c9cd0d89d']);
    expect(logged(second)).toEqual(['5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843']);
  });
});
