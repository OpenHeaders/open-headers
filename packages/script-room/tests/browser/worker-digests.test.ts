/**
 * A worker's digests and its frame's side of them: an ask numbered by
 * the worker and answered under that number, and what a frame does with
 * what its worker said — a digest computed there by the platform and
 * answered to the worker alone, a thread's own word handed on as it is.
 */

import { describe, expect, it, vi } from 'vitest';
import {
  type DigestAnswered,
  type DigestAsked,
  digestsByFrame,
  type FromRoomWorker,
  heardFromWorker,
} from '../../src/browser/worker-digests';
import type { PlatformDigestAsk } from '../../src/platform-digest';
import type { FromThread } from '../../src/threads/thread-link';

function bytes(text: string): Uint8Array<ArrayBuffer> {
  return new Uint8Array(Buffer.from(text));
}

function hex(digest: ArrayBuffer): string {
  return Buffer.from(digest).toString('hex');
}

const ABC: PlatformDigestAsk = { hash: 'SHA-256', data: bytes('abc') };
const ABC_SHA_256 = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';
const SIGNED: PlatformDigestAsk = { hash: 'SHA-256', key: bytes('Jefe'), data: bytes('what do ya want for nothing?') };
const SIGNED_HMAC_SHA_256 = '5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843';

/** What a frame did with one thing its worker said. */
interface Heard {
  answers: DigestAnswered[];
  said: FromThread[];
}

function hears(message: FromRoomWorker, platform?: Parameters<typeof heardFromWorker>[3]): Heard {
  const heard: Heard = { answers: [], said: [] };
  heardFromWorker(
    message,
    (answer) => heard.answers.push(answer),
    (said) => heard.said.push(said),
    platform,
  );
  return heard;
}

function answer(heard: Heard): Promise<DigestAnswered> {
  return vi.waitFor(() => {
    const [first] = heard.answers;
    if (first === undefined) throw new Error('the frame has answered nothing yet');
    return first;
  });
}

describe("a frame's side of what its worker said", () => {
  it("hands a thread's own word on as it is, and answers the worker nothing", () => {
    const heard = hears({ kind: 'ready' });
    expect(heard.said).toEqual([{ kind: 'ready' }]);
    expect(heard.answers).toEqual([]);
  });

  it('computes a digest asked for by its own platform and answers the worker under the ask’s number', async () => {
    const heard = hears({ kind: 'digest', ask: 7, of: ABC });
    const answered = await answer(heard);
    expect(answered).toMatchObject({ kind: 'digested', ask: 7 });
    expect(answered.kind === 'digested' && hex(answered.digest)).toBe(ABC_SHA_256);
    expect(heard.said).toEqual([]);
  });

  it('signs with the key an ask carries', async () => {
    const answered = await answer(hears({ kind: 'digest', ask: 1, of: SIGNED }));
    expect(answered.kind === 'digested' && hex(answered.digest)).toBe(SIGNED_HMAC_SHA_256);
  });

  it.each([
    ['fails later', () => Promise.reject(new Error('the platform said why'))],
    [
      'throws at the ask',
      () => {
        throw new Error('the platform said why');
      },
    ],
  ])('answers "not digested", and none of the platform’s words, when its platform %s', async (_how, platform) => {
    const heard = hears({ kind: 'digest', ask: 3, of: ABC }, platform);
    expect(await answer(heard)).toEqual({ kind: 'not-digested', ask: 3 });
    expect(heard.said).toEqual([]);
  });
});

describe("a worker's digests", () => {
  it('numbers each ask, and each is answered by the answer that carries its number, in any order', async () => {
    const asked: DigestAsked[] = [];
    const digests = digestsByFrame((message) => asked.push(message));
    const first = digests.digest(ABC);
    const second = digests.digest(SIGNED);
    expect(asked).toEqual([
      { kind: 'digest', ask: 1, of: ABC },
      { kind: 'digest', ask: 2, of: SIGNED },
    ]);

    digests.answered({ kind: 'digested', ask: 2, digest: new Uint8Array([2]).buffer });
    digests.answered({ kind: 'digested', ask: 1, digest: new Uint8Array([1]).buffer });
    expect(hex(await first)).toBe('01');
    expect(hex(await second)).toBe('02');
  });

  it('fails an ask its frame could not compute, in a sentence of its own', async () => {
    const digests = digestsByFrame(() => {});
    const asked = digests.digest(ABC);
    digests.answered({ kind: 'not-digested', ask: 1 });
    await expect(asked).rejects.toThrow("the frame's page could not compute this digest");
  });

  it('drops an answer to no ask that is out, and a second answer to one', async () => {
    const digests = digestsByFrame(() => {});
    digests.answered({ kind: 'digested', ask: 9, digest: new ArrayBuffer(1) });
    const asked = digests.digest(ABC);
    digests.answered({ kind: 'digested', ask: 1, digest: new Uint8Array([5]).buffer });
    digests.answered({ kind: 'not-digested', ask: 1 });
    expect(hex(await asked)).toBe('05');
  });
});
