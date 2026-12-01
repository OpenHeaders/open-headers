/**
 * The place gate of a scheduled fire (the workflow runs plan, Decisions
 * log, S76): a fire whose workflow's place is not ready waits — nothing
 * counted, the row keeping a mark of the wait — and the mark is lifted
 * by the first fire that finds the place ready. With it, what tells a
 * host that a backend's wire came up.
 *
 * The cache store and the sync-status slots run for real on a
 * host-storage fake.
 */

import type { WorkflowRunPlace } from '@openheaders/core/execution-place';
import { hostStorage, setHostStorage, wsKeys } from '@openheaders/core/storage';
import type { WorkflowRunCache } from '@openheaders/core/types';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const WORKSPACE = 'ws-tokens';

vi.mock('@openheaders/oracle/sync', () => ({
  requireActiveWorkspaceId: () => WORKSPACE,
}));

import { gatePlaceForFire, onBackendConnected } from '../../src/live/fire-place-gate';
import {
  getWorkflowRunCache,
  putWorkflowRunCache,
  recordRefreshError,
  setLiveValuePropagator,
} from '../../src/live/live-cache-store';
import {
  __resetSyncStatusAggregateForTests,
  dropBackendSyncStatus,
  reportBackendSyncStatus,
  reportBaselineSyncStatus,
} from '../../src/sync/client/sync-status-aggregate';

const WORKFLOW_UID = 'wftokens';
const APP = 'backend-app';
const SERVER = 'backend-server';
/** The evening John Doe closes the desktop app. */
const EVENING = Date.UTC(2026, 11, 1, 22);
const MINUTE = 60_000;

const AT_APP: WorkflowRunPlace = {
  place: 'desktop-app',
  placeName: null,
  state: 'ready',
  reason: { kind: 'delegated', role: 'desktop-app', knobs: [], secretManagers: 0 },
  target: { backendId: APP },
};
const APP_AWAY: WorkflowRunPlace = {
  place: 'desktop-app',
  placeName: null,
  state: 'unsupported',
  reason: { kind: 'preference-unavailable', preferred: 'desktop-app' },
  target: null,
};
const SERVER_AWAY: WorkflowRunPlace = {
  place: 'workspace-server',
  placeName: null,
  state: 'unsupported',
  reason: { kind: 'preference-unavailable', preferred: 'workspace-server' },
  target: null,
};
const SERVER_OFF: WorkflowRunPlace = {
  place: 'workspace-server',
  placeName: null,
  state: 'unsupported',
  reason: { kind: 'server-off' },
  target: null,
};

function createHostStorageFake(): Parameters<typeof setHostStorage>[0] {
  const map = new Map<string, unknown>();
  return {
    get: async (spec) => map.get(spec.key) as never,
    getMany: async (specs) => {
      const out: Record<string, unknown> = {};
      for (const [k, spec] of Object.entries(specs)) out[k] = map.get(spec.key);
      return out as never;
    },
    set: async (spec, value) => {
      map.set(spec.key, value);
    },
    setMany: async (writes) => {
      for (const [spec, value] of writes) map.set(spec.key, value);
    },
    remove: async (specs) => {
      const list = Array.isArray(specs) ? specs : [specs];
      for (const spec of list) map.delete(spec.key);
    },
    getValidated: async () => null,
    getValidatedArray: async () => [],
    subscribe: () => () => undefined,
  };
}

const row = (): Promise<WorkflowRunCache | null> => getWorkflowRunCache(WORKFLOW_UID, null, WORKSPACE);

/** How many times the workspace's cache was written. */
async function writes(): Promise<number> {
  const blob = (await hostStorage.get(wsKeys(WORKSPACE).liveCache)) as { version: number } | undefined;
  return blob?.version ?? 0;
}

/** The workflow's last good run: a token, ten minutes of life. */
function passedRun(extractedAt: number): Promise<WorkflowRunCache> {
  return putWorkflowRunCache(
    {
      workflowUid: WORKFLOW_UID,
      environmentId: null,
      stepCaptures: { token: { access: 't-1' } },
      stepResponseBytes: { token: 24 },
      extractedAt,
      expiresAt: extractedAt + 10 * MINUTE,
    },
    WORKSPACE,
  );
}

function fire(place: WorkflowRunPlace | undefined, nowMs: number): Promise<boolean> {
  return row().then((cache) =>
    gatePlaceForFire({
      place,
      cache,
      workflowUid: WORKFLOW_UID,
      environmentId: null,
      workspaceId: WORKSPACE,
      nowMs,
    }),
  );
}

beforeEach(() => {
  setHostStorage(createHostStorageFake());
  __resetSyncStatusAggregateForTests();
  vi.useFakeTimers();
  vi.setSystemTime(EVENING);
});

afterEach(() => {
  setLiveValuePropagator(null);
  vi.useRealTimers();
});

describe('a fire whose place is not ready', () => {
  it('waits, and the row keeps since when, for which place and why — the value, the counts and the circuit as they were', async () => {
    const before = await passedRun(EVENING - 10 * MINUTE);

    expect(await fire(APP_AWAY, EVENING)).toBe(false);

    expect(await row()).toEqual({
      ...before,
      placeWait: { since: EVENING, place: 'desktop-app', reason: 'preference-unavailable' },
    });
  });

  it('writes nothing on the next fire that still waits: the wait counts from the first', async () => {
    await passedRun(EVENING - 10 * MINUTE);
    await fire(APP_AWAY, EVENING);
    const written = await writes();

    expect(await fire(APP_AWAY, EVENING + MINUTE)).toBe(false);

    expect(await writes()).toBe(written);
    expect((await row())?.placeWait?.since).toBe(EVENING);
  });

  it('keeps the time and says the new reason when the place it waits for changes', async () => {
    await passedRun(EVENING - 10 * MINUTE);
    await fire(SERVER_OFF, EVENING);

    expect(await fire(SERVER_AWAY, EVENING + MINUTE)).toBe(false);

    expect((await row())?.placeWait).toEqual({
      since: EVENING,
      place: 'workspace-server',
      reason: 'preference-unavailable',
    });
  });

  it('waits for a workflow that has never run, and makes no row for it', async () => {
    expect(await fire(APP_AWAY, EVENING)).toBe(false);

    expect(await row()).toBeNull();
    expect(await writes()).toBe(0);
  });

  it('tells no peer: the mark is this device’s alone', async () => {
    await passedRun(EVENING - 10 * MINUTE);
    const propagated = vi.fn();
    setLiveValuePropagator(propagated);

    await fire(APP_AWAY, EVENING);

    expect(propagated).not.toHaveBeenCalled();
  });
});

describe('a fire whose place is ready', () => {
  it('goes on, and lifts the mark a waiting fire left', async () => {
    const before = await passedRun(EVENING - 10 * MINUTE);
    await fire(APP_AWAY, EVENING);

    expect(await fire(AT_APP, EVENING + 14 * 60 * MINUTE)).toBe(true);

    expect(await row()).toEqual(before);
  });

  it('goes on and writes nothing where no fire was waiting', async () => {
    await passedRun(EVENING - 10 * MINUTE);
    const written = await writes();

    expect(await fire(AT_APP, EVENING)).toBe(true);

    expect(await writes()).toBe(written);
  });

  it('goes on, on a host that reads no place', async () => {
    await passedRun(EVENING - 10 * MINUTE);
    const written = await writes();

    expect(await fire(undefined, EVENING)).toBe(true);

    expect(await writes()).toBe(written);
  });
});

describe('the mark and a run’s own writes', () => {
  it('is gone from the row a run that passed writes', async () => {
    await passedRun(EVENING - 10 * MINUTE);
    await fire(APP_AWAY, EVENING);

    await passedRun(EVENING + MINUTE);

    expect((await row())?.placeWait).toBeUndefined();
  });

  it('stays through a run that failed — a refused press says nothing of the place being back', async () => {
    await passedRun(EVENING - 10 * MINUTE);
    await fire(APP_AWAY, EVENING);

    await recordRefreshError(
      {
        workflowUid: WORKFLOW_UID,
        environmentId: null,
        message: 'This workflow is set to run on the desktop app, and it is not connected.',
        failedStepId: 'token',
        extractorOk: true,
      },
      WORKSPACE,
    );

    const after = await row();
    expect(after?.consecutiveFailures).toBe(1);
    expect(after?.placeWait).toEqual({ since: EVENING, place: 'desktop-app', reason: 'preference-unavailable' });
  });
});

describe('a backend’s wire coming up', () => {
  const up = (backendId: string): void => reportBackendSyncStatus(backendId, { state: 'green', message: 'Connected' });
  const down = (backendId: string): void =>
    reportBackendSyncStatus(backendId, { state: 'red', message: 'Disconnected' });

  it('wakes the host once, the moment the wire is up', () => {
    const wake = vi.fn();
    onBackendConnected(wake);

    reportBackendSyncStatus(APP, { state: 'yellow', message: 'Connecting' });
    expect(wake).not.toHaveBeenCalled();

    up(APP);
    expect(wake).toHaveBeenCalledTimes(1);
  });

  it('says nothing for a wire that goes down, stays up, or is dropped, and nothing for the host’s own status', () => {
    up(APP);
    const wake = vi.fn();
    onBackendConnected(wake);

    up(APP);
    reportBaselineSyncStatus({ state: 'green', message: 'Serving' });
    down(APP);
    dropBackendSyncStatus(APP);

    expect(wake).not.toHaveBeenCalled();
  });

  it('wakes again each time a wire comes back, and for each backend', () => {
    const wake = vi.fn();
    onBackendConnected(wake);

    up(APP);
    down(APP);
    up(APP);
    up(SERVER);

    expect(wake).toHaveBeenCalledTimes(3);
  });

  it('stops once unsubscribed', () => {
    const wake = vi.fn();
    const stop = onBackendConnected(wake);

    stop();
    up(APP);

    expect(wake).not.toHaveBeenCalled();
  });
});
