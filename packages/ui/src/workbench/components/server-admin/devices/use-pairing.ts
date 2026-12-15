/**
 * One pairing as a dialog runs it: a code asked of the server for a
 * named device and its user, watched once a second until the device
 * takes it or its five minutes run out, and given back if the dialog
 * closes first. The secret never comes here: the device that takes the
 * code is the only one that receives it.
 */

import { hostBridge } from '@openheaders/core/bridge';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ListenAddress } from './server-address';

const POLL_INTERVAL_MS = 1_000;

export interface PairingAsk {
  deviceLabel: string;
  userId?: string;
}

export interface ActivePairing {
  code: string;
  /** When this dialog was given the code: the start of the time its bar draws. */
  startedAt: number;
  expiresAt: number;
  port: number;
  addresses: readonly ListenAddress[];
  /** The pages that hand a token to a device with no box for a code. */
  links: ReadonlyArray<{ url: string; iface: string | null }>;
}

export type PairingState =
  | { status: 'idle' }
  | { status: 'starting' }
  | { status: 'refused'; message: string }
  | { status: 'waiting' | 'expired'; pairing: ActivePairing }
  /** `tokenId` is the line of the ledger the device now stands on; null from a server that does not say it. */
  | { status: 'paired'; pairing: ActivePairing; tokenId: string | null };

export interface Pairing {
  state: PairingState;
  /** The clock the countdown reads, moved once a second while a code waits. */
  now: number;
  start: (ask: PairingAsk) => Promise<void>;
  /** Gives a waiting code back and returns to the start. */
  end: () => void;
}

export function usePairing(): Pairing {
  const [state, setState] = useState<PairingState>({ status: 'idle' });
  const [now, setNow] = useState(() => Date.now());
  const starting = useRef(false);
  const latest = useRef(state);
  latest.current = state;

  const start = useCallback(async (ask: PairingAsk): Promise<void> => {
    if (starting.current) return;
    starting.current = true;
    setState({ status: 'starting' });
    try {
      const answer = await hostBridge.call('oh.daemon.pairing.start', ask);
      if (!answer.ok) {
        setState({ status: 'refused', message: answer.error });
        return;
      }
      const startedAt = Date.now();
      setNow(startedAt);
      setState({
        status: 'waiting',
        pairing: {
          code: answer.code,
          startedAt,
          expiresAt: answer.expiresAt,
          port: answer.port,
          addresses: answer.pairingUrls.map((entry) => ({ host: entry.host, iface: entry.iface })),
          links: answer.pairingUrls.map((entry) => ({ url: entry.url, iface: entry.iface ?? null })),
        },
      });
    } catch (err) {
      setState({ status: 'refused', message: (err as Error).message });
    } finally {
      starting.current = false;
    }
  }, []);

  const end = useCallback(() => {
    const current = latest.current;
    if (current.status === 'waiting') {
      hostBridge.call('oh.daemon.pairing.cancel', { code: current.pairing.code }).catch(() => undefined);
    }
    setState({ status: 'idle' });
  }, []);

  const waitingCode = state.status === 'waiting' ? state.pairing.code : null;
  useEffect(() => {
    if (waitingCode === null) return;
    const interval = window.setInterval(() => {
      setNow(Date.now());
      void hostBridge
        .call('oh.daemon.pairing.list')
        .then((answer) => {
          const mine = answer.pairs.find((pair) => pair.code === waitingCode);
          setState((current) => {
            if (current.status !== 'waiting' || current.pairing.code !== waitingCode) return current;
            if (mine === undefined || mine.status === 'expired') return { ...current, status: 'expired' };
            if (mine.status === 'pending') return current;
            return { status: 'paired', pairing: current.pairing, tokenId: mine.tokenId ?? null };
          });
        })
        .catch(() => undefined);
    }, POLL_INTERVAL_MS);
    return () => window.clearInterval(interval);
  }, [waitingCode]);

  return { state, now, start, end };
}
