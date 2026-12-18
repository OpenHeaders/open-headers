/**
 * One of our own sends and the headers the browser gives a listener only
 * on request: a capture holds them for its window alone, however it ends,
 * and says when the fetch may go.
 */

import { beforeEach, describe, expect, it } from 'vitest';
import { HeaderOptInDemand } from '@/background/correlator-host/header-opt-in-demand';
import { registerExtensionTrafficSource, startWireCapture } from '@/background/modules/request-executor/wire-capture';

const SEND = { method: 'GET', url: 'https://api.openheaders.io/v1/session', credentialsMode: 'omit' } as const;

interface Gate {
  readonly whenReady: () => Promise<void>;
  open(): void;
  fail(): void;
}

function makeGate(): Gate {
  let open: () => void = () => {};
  let fail: () => void = () => {};
  const ready = new Promise<void>((resolve, reject) => {
    open = resolve;
    fail = () => reject(new Error('the ledger could not be read'));
  });
  return { whenReady: () => ready, open, fail };
}

function installSource(demand: HeaderOptInDemand, gate: Gate): void {
  registerExtensionTrafficSource(() => () => {}, {
    hold: () => demand.hold('one of our own sends'),
    whenReady: gate.whenReady,
  });
}

async function isSettled(promise: Promise<void>): Promise<boolean> {
  let settled = false;
  void promise.then(() => {
    settled = true;
  });
  await new Promise((resolve) => setTimeout(resolve, 0));
  return settled;
}

describe('startWireCapture and the header opt-in', () => {
  let demand: HeaderOptInDemand;
  let gate: Gate;

  beforeEach(() => {
    demand = new HeaderOptInDemand();
    gate = makeGate();
    installSource(demand, gate);
  });

  it('holds the headers from the start of the capture', () => {
    startWireCapture(SEND);
    expect(demand.holders).toEqual(['one of our own sends']);
  });

  it('is ready only once the hold is in force', async () => {
    const capture = startWireCapture(SEND);
    expect(await isSettled(capture.ready)).toBe(false);
    gate.open();
    expect(await isSettled(capture.ready)).toBe(true);
  });

  it('is ready all the same when the hold could not be met', async () => {
    const capture = startWireCapture(SEND);
    gate.fail();
    await expect(capture.ready).resolves.toBeUndefined();
  });

  it('gives them back when the capture settles', async () => {
    const capture = startWireCapture(SEND);
    await capture.settle();
    expect(demand.isHeld).toBe(false);
  });

  it('gives them back when the capture settles for a failed send', async () => {
    const capture = startWireCapture(SEND);
    await capture.settleNetError();
    expect(demand.isHeld).toBe(false);
  });

  it('gives them back when the capture is abandoned, and once only', async () => {
    const other = demand.hold('a Network list');
    const capture = startWireCapture(SEND);
    capture.cancel();
    capture.cancel();
    await capture.settle();
    expect(demand.holders).toEqual(['a Network list']);
    other();
  });

  it('holds once a send while several are in flight', async () => {
    const first = startWireCapture(SEND);
    const second = startWireCapture(SEND);
    expect(demand.holders).toHaveLength(2);
    await first.settle();
    expect(demand.isHeld).toBe(true);
    second.cancel();
    expect(demand.isHeld).toBe(false);
  });

  it('holds nothing where the source keeps no header back', async () => {
    registerExtensionTrafficSource(() => () => {});
    const capture = startWireCapture(SEND);
    expect(demand.isHeld).toBe(false);
    await expect(capture.ready).resolves.toBeUndefined();
    capture.cancel();
  });
});
