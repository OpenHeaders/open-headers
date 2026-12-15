/**
 * Main-process half of the desktop's `pairWithCode` capability: the
 * renderer is a file origin every server refuses, so the one request a
 * pairing code costs — the server's `/pair/<code>/confirm` — is made
 * here, over Node's `fetch`. The dispatcher hands the exchange only a
 * well-formed input and relays the exchange's own result.
 */

import type { PairWithCodeInput, PairWithCodeResult } from '@openheaders/core/capabilities';
import { exchangePairingCode } from '@openheaders/core/identity';

export interface PairWithCodeRpcOptions {
  /** Test seam; defaults to the core exchange over Node's `fetch`. */
  readonly exchange?: (input: PairWithCodeInput) => Promise<PairWithCodeResult>;
}

export interface PairWithCodeRpc {
  /** Answers `oh.pairWithCode`; undefined for any other type (the sign-in plane's idiom). */
  dispatch(type: unknown, message: Record<string, unknown>): Promise<PairWithCodeResult> | undefined;
}

export function createPairWithCodeRpc(options: PairWithCodeRpcOptions = {}): PairWithCodeRpc {
  const exchange = options.exchange ?? ((input: PairWithCodeInput) => exchangePairingCode(input));
  return {
    dispatch(type, message) {
      if (type !== 'oh.pairWithCode') return undefined;
      const { url, code, deviceLabel } = message;
      if (typeof url !== 'string' || typeof code !== 'string') {
        return Promise.resolve({ ok: false, reason: 'error', message: 'A pairing needs an address and a code.' });
      }
      return exchange({ url, code, ...(typeof deviceLabel === 'string' ? { deviceLabel } : {}) });
    },
  };
}
