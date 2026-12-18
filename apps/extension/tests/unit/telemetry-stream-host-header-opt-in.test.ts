/**
 * A desktop watch session and the headers the browser gives a listener
 * only on request: held from the forwarded subscribe to the session's
 * teardown, one hold a session, none for a wire that is not served.
 */

import '@openheaders/ui/workbench/settings/schema';
import { TELEMETRY_LIFECYCLE_CONSUMER_TYPE, TELEMETRY_LIFECYCLE_DETACH_TYPE } from '@openheaders/core/protocol';
import { RequestLifecycleHub } from '@openheaders/oracle/request-lifecycle-hub';
import { RequestLifecycleStore } from '@openheaders/oracle/request-lifecycle-store';
import type {
  BackendWireHandle,
  InboundFrameHandler,
} from '@openheaders/oracle/sync/client/backend-connection-manager';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HeaderOptInDemand } from '@/background/correlator-host/header-opt-in-demand';
import { __resetForTests as resetTabTelemetry } from '@/background/modules/tab-telemetry';
import { startTelemetryStreamHost, type TelemetryStreamHost } from '@/background/telemetry-stream-host';

const TAB_ID = 7;

function makeWire(backendId: string, loopback: boolean): BackendWireHandle {
  return {
    backendId,
    record: () => {
      throw new Error('record() not used by the telemetry host');
    },
    isLoopback: () => loopback,
    isConnected: () => true,
    send: () => true,
  };
}

interface Harness {
  readonly host: TelemetryStreamHost;
  readonly demand: HeaderOptInDemand;
  readonly wire: BackendWireHandle;
  readonly offDeviceWire: BackendWireHandle;
  subscribe(consumerId: string, wire?: BackendWireHandle): Promise<boolean>;
  detach(consumerId: string): Promise<boolean>;
  closeWire(wire: BackendWireHandle): void;
}

function makeHarness(): Harness {
  const demand = new HeaderOptInDemand();
  const wire = makeWire('b1', true);
  const offDeviceWire = makeWire('b2', false);
  let inbound: InboundFrameHandler | null = null;
  const closeSubscribers: Array<(closed: BackendWireHandle) => void> = [];
  const host = startTelemetryStreamHost({
    hub: new RequestLifecycleHub({ store: new RequestLifecycleStore() }),
    send: () => true,
    registerInbound: (handler) => {
      inbound = handler;
      return () => {
        inbound = null;
      };
    },
    subscribeClose: (listener) => {
      closeSubscribers.push(listener);
      return () => undefined;
    },
    listWires: () => [wire, offDeviceWire],
    queryTabs: async () => [],
    holdHeaderOptIn: () => demand.hold('a desktop watch'),
  });
  const deliver = async (frame: unknown, from: BackendWireHandle): Promise<boolean> => {
    if (!inbound) throw new Error('inbound handler not registered');
    return await inbound(frame, from);
  };
  return {
    host,
    demand,
    wire,
    offDeviceWire,
    subscribe: (consumerId, from = wire) =>
      deliver(
        { type: TELEMETRY_LIFECYCLE_CONSUMER_TYPE, tabId: TAB_ID, consumerId, message: { kind: 'subscribe' } },
        from,
      ),
    detach: (consumerId) => deliver({ type: TELEMETRY_LIFECYCLE_DETACH_TYPE, tabId: TAB_ID, consumerId }, wire),
    closeWire: (closed) => {
      for (const listener of closeSubscribers) listener(closed);
    },
  };
}

beforeEach(() => {
  vi.useFakeTimers();
  resetTabTelemetry();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('startTelemetryStreamHost and the header opt-in', () => {
  it('holds nothing while nobody watches', () => {
    const h = makeHarness();
    expect(h.demand.isHeld).toBe(false);
    h.host.dispose();
  });

  it('holds the headers from a session’s subscribe to its detach', async () => {
    const h = makeHarness();
    await h.subscribe('c1');
    expect(h.demand.holders).toEqual(['a desktop watch']);
    await h.detach('c1');
    expect(h.demand.isHeld).toBe(false);
    h.host.dispose();
  });

  it('holds once a session: a second subscribe of one takes nothing more, a second viewer takes its own', async () => {
    const h = makeHarness();
    await h.subscribe('c1');
    await h.subscribe('c1');
    expect(h.demand.holders).toHaveLength(1);
    await h.subscribe('c2');
    expect(h.demand.holders).toHaveLength(2);
    await h.detach('c1');
    expect(h.demand.holders).toHaveLength(1);
    h.host.dispose();
  });

  it('gives back every session’s hold when their wire closes', async () => {
    const h = makeHarness();
    await h.subscribe('c1');
    await h.subscribe('c2');
    h.closeWire(h.wire);
    expect(h.demand.isHeld).toBe(false);
    h.host.dispose();
  });

  it('gives back what stands when the host is disposed of', async () => {
    const h = makeHarness();
    await h.subscribe('c1');
    h.host.dispose();
    expect(h.demand.isHeld).toBe(false);
  });

  it('holds nothing for a wire from another device', async () => {
    const h = makeHarness();
    await h.subscribe('c1', h.offDeviceWire);
    expect(h.demand.isHeld).toBe(false);
    h.host.dispose();
  });
});
