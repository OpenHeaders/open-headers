/**
 * Coverage for the extension's `pairWithCode` capability (WS-A2): it is
 * core's exchange, made from the calling surface, behind the one gate
 * the extension adds — the require-NM posture, which refuses a manual
 * credential for the desktop app's own address.
 *
 * The exchange's contract (where the request goes, what it carries, how
 * each answer reads) is pinned in core's `pairing-code-exchange` suite;
 * the server's side in oracle-host-node's `pairing-http` suite.
 */

import { afterEach, describe, expect, it, vi } from 'vitest';
// Register the settings schema so the require-NM gate resolves its
// default (the nm-bootstrap idiom for suites touching consent gates).
import '@openheaders/ui/workbench/settings/schema';
import { set as setSetting } from '@openheaders/ui/workbench/settings/store';
import { pairWithCode } from '@/host/pair-with-code';

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('pairWithCode (extension)', () => {
  it("makes the exchange over the surface's own fetch", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ ok: true, secret: 'oh_abc', tokenId: 'tid-1' }));
    vi.stubGlobal('fetch', fetchMock);

    const result = await pairWithCode({ url: 'ws://127.0.0.1:8137', code: '424242', deviceLabel: 'Work Chrome' });

    expect(result).toEqual({ ok: true, token: 'oh_abc', tokenId: 'tid-1' });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('http://127.0.0.1:8137/pair/424242/confirm');
    expect(JSON.parse(init.body)).toEqual({ deviceLabel: 'Work Chrome' });
  });

  it("answers the exchange's refusal as it is", async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ ok: false, reason: 'expired' }, 410)));
    expect(await pairWithCode({ url: 'ws://127.0.0.1:8137', code: '424242' })).toEqual({
      ok: false,
      reason: 'expired',
    });
  });

  describe('require-NM posture (backend.requireNmIdentity)', () => {
    afterEach(() => {
      setSetting('backend.requireNmIdentity', false);
    });

    it('refuses a loopback pairing without dialing when the posture is on', async () => {
      setSetting('backend.requireNmIdentity', true);
      const fetchMock = vi.fn();
      vi.stubGlobal('fetch', fetchMock);
      const result = await pairWithCode({ url: 'ws://127.0.0.1:8137', code: '424242' });
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.reason).toBe('error');
        expect(result.message).toContain('verified pairing');
      }
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('leaves remote back-ends pairable under the posture', async () => {
      setSetting('backend.requireNmIdentity', true);
      const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ ok: true, secret: 'oh_r', tokenId: 't-r' }));
      vi.stubGlobal('fetch', fetchMock);
      const result = await pairWithCode({ url: 'wss://daemon.openheaders.io:9000', code: '424242' });
      expect(result).toEqual({ ok: true, token: 'oh_r', tokenId: 't-r' });
    });
  });
});
