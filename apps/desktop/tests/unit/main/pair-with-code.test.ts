/**
 * The desktop's main-process `pairWithCode` plane — the one
 * `oh.pairWithCode` channel relayed onto the core exchange, so the
 * renderer (a file origin every server refuses) gets the exchange's own
 * result union back. The exchange itself is pinned in core; here: which
 * channel it answers, what it hands on, and what it refuses unasked.
 */

import type { PairWithCodeInput, PairWithCodeResult } from '@openheaders/core/capabilities';
import { describe, expect, it, vi } from 'vitest';
import { createPairWithCodeRpc } from '../../../src/main/pair-with-code';

const PAIRED: PairWithCodeResult = { ok: true, token: 'oh_abc', tokenId: 'tid-1' };

function exchanging(result: PairWithCodeResult) {
  return vi.fn<(input: PairWithCodeInput) => Promise<PairWithCodeResult>>(async () => result);
}

describe('desktop pairWithCode rpc', () => {
  it('answers only its own channel', () => {
    const plane = createPairWithCodeRpc({ exchange: exchanging(PAIRED) });
    expect(plane.dispatch('oh.backendProbe', {})).toBeUndefined();
    expect(plane.dispatch('oh.serverSignIn.start', {})).toBeUndefined();
  });

  it('hands the address, the code and the label to the exchange and answers its result', async () => {
    const exchange = exchanging(PAIRED);
    const plane = createPairWithCodeRpc({ exchange });
    const input = { url: 'wss://sync.openheaders.io', code: '424242', deviceLabel: "John Doe's laptop" };
    expect(await plane.dispatch('oh.pairWithCode', input)).toEqual(PAIRED);
    expect(exchange).toHaveBeenCalledWith(input);
  });

  it('hands on no label where none was sent', async () => {
    const exchange = exchanging(PAIRED);
    const plane = createPairWithCodeRpc({ exchange });
    await plane.dispatch('oh.pairWithCode', { url: 'ws://127.0.0.1:8137', code: '424242', deviceLabel: 7 });
    expect(exchange).toHaveBeenCalledWith({ url: 'ws://127.0.0.1:8137', code: '424242' });
  });

  it("answers the exchange's refusal as it is", async () => {
    const expired: PairWithCodeResult = { ok: false, reason: 'expired' };
    const plane = createPairWithCodeRpc({ exchange: exchanging(expired) });
    expect(await plane.dispatch('oh.pairWithCode', { url: 'ws://127.0.0.1:8137', code: '424242' })).toEqual(expired);
  });

  it.each([
    ['no address', { code: '424242' }],
    ['an address that is no text', { url: 8137, code: '424242' }],
    ['no code', { url: 'ws://127.0.0.1:8137' }],
    ['a code that is no text', { url: 'ws://127.0.0.1:8137', code: 424242 }],
  ])('refuses a message with %s and asks the server nothing', async (_what, message) => {
    const exchange = exchanging(PAIRED);
    const plane = createPairWithCodeRpc({ exchange });
    expect(await plane.dispatch('oh.pairWithCode', message)).toMatchObject({ ok: false, reason: 'error' });
    expect(exchange).not.toHaveBeenCalled();
  });
});
