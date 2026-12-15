/**
 * A pairing code exchanged for the device's token: one POST to the
 * server's `/pair/<code>/confirm`, the route its own pairing page
 * submits, asked for as JSON. The route rides the socket the WebSocket
 * server is bound to, so its origin is the configured address with
 * `ws→http` / `wss→https`. Every host that pairs by code runs this one
 * exchange, from whichever of its processes may dial the server.
 */

import type { PairWithCodeInput, PairWithCodeResult } from '../capabilities/registry';
import { wsUrlToHttpOrigin } from './server-sign-in-client';

type ServerReason = 'unknown' | 'expired' | 'consumed';

interface ConfirmAnswer {
  ok?: unknown;
  secret?: unknown;
  tokenId?: unknown;
  reason?: unknown;
}

function isServerReason(value: unknown): value is ServerReason {
  return value === 'unknown' || value === 'expired' || value === 'consumed';
}

export async function exchangePairingCode(
  input: PairWithCodeInput,
  request: typeof fetch = fetch,
): Promise<PairWithCodeResult> {
  const origin = wsUrlToHttpOrigin(input.url);
  if (!origin) {
    return { ok: false, reason: 'error', message: 'Backend URL must be a ws:// or wss:// address.' };
  }
  const code = input.code.trim();
  if (!/^\d+$/.test(code)) {
    return { ok: false, reason: 'error', message: 'Pairing code must be digits only.' };
  }

  let response: Response;
  try {
    response = await request(`${origin}/pair/${encodeURIComponent(code)}/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(input.deviceLabel ? { deviceLabel: input.deviceLabel } : {}),
    });
  } catch {
    // Refused, unresolved or a failed TLS handshake: nothing answers at that address.
    return { ok: false, reason: 'unreachable' };
  }

  let answer: ConfirmAnswer;
  try {
    answer = (await response.json()) as ConfirmAnswer;
  } catch {
    return { ok: false, reason: 'error', message: 'The back-end returned an unexpected response.' };
  }

  if (answer.ok === true && typeof answer.secret === 'string' && typeof answer.tokenId === 'string') {
    return { ok: true, token: answer.secret, tokenId: answer.tokenId };
  }
  if (isServerReason(answer.reason)) return { ok: false, reason: answer.reason };
  return { ok: false, reason: 'error', message: 'The back-end could not complete pairing.' };
}
