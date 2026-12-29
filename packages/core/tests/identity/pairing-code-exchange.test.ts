/**
 * A pairing code's exchange as every host runs it: where the request
 * goes (the address with ws→http), what it carries, and how each answer
 * of the server and each fault on the way reads in the result. The
 * server's side is pinned in oracle-host-node's `pairing-http` suite.
 */

import { describe, expect, it, vi } from 'vitest';
import { exchangePairingCode } from '../../src/identity';

function answering(payload: unknown, status = 200): typeof fetch {
  return vi.fn<typeof fetch>(
    async () => new Response(JSON.stringify(payload), { status, headers: { 'content-type': 'application/json' } }),
  );
}

function sent(request: typeof fetch): { url: string; init: RequestInit } {
  const [url, init] = vi.mocked(request).mock.calls[0];
  return { url: String(url), init: init ?? {} };
}

describe('exchangePairingCode', () => {
  it('posts the code to the confirm route of the address and answers the token', async () => {
    const request = answering({ ok: true, secret: 'oh_abc', tokenId: 'tid-1' });

    const result = await exchangePairingCode(
      { url: 'ws://127.0.0.1:8137', code: '424242', deviceLabel: "John Doe's laptop" },
      request,
    );

    expect(result).toEqual({ ok: true, token: 'oh_abc', tokenId: 'tid-1' });
    const { url, init } = sent(request);
    expect(url).toBe('http://127.0.0.1:8137/pair/424242/confirm');
    expect(init.method).toBe('POST');
    expect(init.headers).toMatchObject({ Accept: 'application/json', 'Content-Type': 'application/json' });
    expect(JSON.parse(String(init.body))).toEqual({ deviceLabel: "John Doe's laptop" });
  });

  it('asks a wss address over https, with no label where none was given', async () => {
    const request = answering({ ok: true, secret: 'oh_x', tokenId: 't' });

    await exchangePairingCode({ url: 'wss://sync.openheaders.io:9000', code: '111111' }, request);

    const { url, init } = sent(request);
    expect(url).toBe('https://sync.openheaders.io:9000/pair/111111/confirm');
    expect(JSON.parse(String(init.body))).toEqual({});
  });

  it('sends no label where the one given is empty', async () => {
    const request = answering({ ok: true, secret: 'oh_x', tokenId: 't' });

    await exchangePairingCode({ url: 'ws://127.0.0.1:8137', code: '424242', deviceLabel: '' }, request);

    expect(JSON.parse(String(sent(request).init.body))).toEqual({});
  });

  it('takes a code typed with spaces around it', async () => {
    const request = answering({ ok: true, secret: 'oh_x', tokenId: 't' });

    await exchangePairingCode({ url: 'ws://127.0.0.1:8137', code: ' 424242 ' }, request);

    expect(sent(request).url).toBe('http://127.0.0.1:8137/pair/424242/confirm');
  });

  it.each(['unknown', 'expired', 'consumed'] as const)('answers the server\'s reason "%s" as it is', async (reason) => {
    const result = await exchangePairingCode(
      { url: 'ws://127.0.0.1:8137', code: '424242' },
      answering({ ok: false, reason }, 410),
    );
    expect(result).toEqual({ ok: false, reason });
  });

  it('takes no token from an answer that is a refusal', async () => {
    const result = await exchangePairingCode(
      { url: 'ws://127.0.0.1:8137', code: '424242' },
      answering({ ok: false, reason: 'consumed', secret: 'oh_abc', tokenId: 'tid-1' }, 410),
    );
    expect(result).toEqual({ ok: false, reason: 'consumed' });
  });

  it('reads a request that never lands as an address nothing answers at', async () => {
    const request = vi.fn<typeof fetch>(async () => {
      throw new Error('ECONNREFUSED');
    });
    expect(await exchangePairingCode({ url: 'ws://127.0.0.1:8137', code: '424242' }, request)).toEqual({
      ok: false,
      reason: 'unreachable',
    });
  });

  it('refuses an address that is no ws address before any request', async () => {
    const request = answering({});
    const result = await exchangePairingCode({ url: 'http://127.0.0.1:8137', code: '424242' }, request);
    expect(result).toMatchObject({ ok: false, reason: 'error' });
    expect(request).not.toHaveBeenCalled();
  });

  it('refuses a code that is not digits before any request', async () => {
    const request = answering({});
    const result = await exchangePairingCode({ url: 'ws://127.0.0.1:8137', code: 'abc123' }, request);
    expect(result).toMatchObject({ ok: false, reason: 'error' });
    expect(request).not.toHaveBeenCalled();
  });

  it('refuses a code that goes on past its digits before any request', async () => {
    const request = answering({});
    const result = await exchangePairingCode({ url: 'ws://127.0.0.1:8137', code: '123abc' }, request);
    expect(result).toMatchObject({ ok: false, reason: 'error' });
    expect(request).not.toHaveBeenCalled();
  });

  it('reads an answer that is no JSON as an error', async () => {
    const request = vi.fn<typeof fetch>(async () => new Response('not json', { status: 200 }));
    expect(await exchangePairingCode({ url: 'ws://127.0.0.1:8137', code: '424242' }, request)).toMatchObject({
      ok: false,
      reason: 'error',
    });
  });

  it('reads a refusal with a reason it does not know as an error', async () => {
    const result = await exchangePairingCode(
      { url: 'ws://127.0.0.1:8137', code: '424242' },
      answering({ ok: false, reason: 'throttled' }, 429),
    );
    expect(result).toMatchObject({ ok: false, reason: 'error' });
  });

  it('reads an accepted answer with no token in it as an error', async () => {
    const result = await exchangePairingCode({ url: 'ws://127.0.0.1:8137', code: '424242' }, answering({ ok: true }));
    expect(result).toMatchObject({ ok: false, reason: 'error' });
  });

  it.each([
    ['a token id and no secret', { ok: true, tokenId: 'tid-1' }],
    ['a secret and no token id', { ok: true, secret: 'oh_abc' }],
  ])('reads an accepted answer with %s as an error', async (_what, payload) => {
    const result = await exchangePairingCode({ url: 'ws://127.0.0.1:8137', code: '424242' }, answering(payload));
    expect(result).toMatchObject({ ok: false, reason: 'error' });
  });
});
