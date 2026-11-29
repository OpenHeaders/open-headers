/**
 * `BackendRowOutcomeToast` — the workbench shell's always-mounted piece
 * for the row in progress. Pins that a landing and an ended try are
 * said aloud while the Sync page is away and not while it is on screen,
 * that the flow is handed this surface's re-pin, that the desktop app
 * is named as a place, that a repaired sign-in is said as made again,
 * and that a changed address is said once its wire opened there.
 */

import {
  __clearBackendsForTests,
  createBackend,
  getBackends,
  refreshBackendsFromHostStorage,
  updateBackend,
} from '@openheaders/core/backends';
import {
  registerCapability,
  type ServerMetaRead,
  type ServerSignInApi,
  unregisterCapability,
} from '@openheaders/core/capabilities';
import type { ProbeConnectionResult } from '@openheaders/core/identity';
import { type HostStorage, setHostStorage } from '@openheaders/core/storage';
import { setCurrentHost } from '@openheaders/ui/shared/host-vocabulary';
import { SurfaceWorkspaceAdoptProvider } from '@openheaders/ui/workbench/hooks/SurfaceWorkspaceAdoptContext';
import BackendRowOutcomeToast from '@openheaders/ui/workbench/settings/components/BackendRowOutcomeToast';
import {
  __resetRowInProgressForTests,
  beginAddressChange,
  beginDesktopRow,
  beginRepair,
  beginRow,
  connectRowWithToken,
  getRowInProgress,
  setRowSurfaceMounted,
  setRowText,
  submitRow,
} from '@openheaders/ui/workbench/settings/components/backend-row-in-progress';
import { cleanup, render, waitFor } from '@testing-library/react';
import { App as AntApp } from 'antd';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

function createHostStorageFake(): HostStorage {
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

const META: Record<string, ServerMetaRead> = {
  '/auth/setup/meta': { answer: 'json', payload: { unclaimed: false, requiresCode: false } },
  '/auth/password/meta': { answer: 'json', payload: { enabled: true } },
};

const WELCOMED: ProbeConnectionResult = {
  ok: true,
  latencyMs: 4,
  protocolVersion: 1,
  role: 'daemon',
  agent: 'daemon',
  orgId: 'org-acme',
  orgName: 'Acme',
  user: null,
};

const adopt = vi.fn(async () => undefined);
const start = vi.fn<ServerSignInApi['start']>();

function mount(): void {
  render(
    <AntApp>
      <SurfaceWorkspaceAdoptProvider adopt={adopt}>
        <BackendRowOutcomeToast />
      </SurfaceWorkspaceAdoptProvider>
    </AntApp>,
  );
}

/** The draft row on an answered server address. */
async function answeredRow(): Promise<void> {
  beginRow();
  setRowText('https://team.openheaders.io');
  submitRow();
  await waitFor(() => expect(getRowInProgress().row?.phase).toBe('answered'));
}

beforeEach(async () => {
  setCurrentHost('extension');
  setHostStorage(createHostStorageFake());
  __clearBackendsForTests();
  await refreshBackendsFromHostStorage();
  __resetRowInProgressForTests();
  adopt.mockClear();
  start.mockReset().mockResolvedValue({ ok: false, reason: 'forbidden' });
  const api: ServerSignInApi = {
    start,
    poll: async () => ({ status: 'pending', retryAfterMs: 1_000 }),
    cancel: async () => undefined,
    signOut: async () => ({ ok: true }),
    fetchMeta: async ({ path }) => META[path] ?? { answer: 'other', status: 200 },
  };
  registerCapability('serverSignIn', () => api);
  registerCapability('backendProbe', async () => WELCOMED);
});

afterEach(() => {
  cleanup();
  unregisterCapability('serverSignIn');
  unregisterCapability('backendProbe');
  unregisterCapability('nmAutoPair');
});

describe('BackendRowOutcomeToast', () => {
  it('says how a try ended while the Sync page is away', async () => {
    mount();
    await answeredRow();
    await waitFor(() =>
      expect(document.body.textContent).toContain('team.openheaders.io refused the sign-in request from this device.'),
    );
  });

  it('says nothing while the page that draws the row is on screen', async () => {
    mount();
    setRowSurfaceMounted(true);
    await answeredRow();
    await waitFor(() => expect(getRowInProgress().row).toMatchObject({ ending: 'forbidden' }));
    expect(document.body.textContent).not.toContain('refused the sign-in request');
  });

  it("says a landing and what it brought, having followed the surface onto the place's workspace", async () => {
    mount();
    start.mockResolvedValue({ ok: false, reason: 'error' });
    setRowSurfaceMounted(true);
    await answeredRow();
    setRowSurfaceMounted(false);
    connectRowWithToken('oh_token');
    await waitFor(() => expect(getRowInProgress().landings).toHaveLength(1));
    expect(adopt).toHaveBeenCalledTimes(1);
    expect(getBackends()[0]).toMatchObject({ enabled: true, authToken: 'oh_token' });
    await waitFor(() =>
      expect(document.body.textContent).toContain(
        'Connected to team.openheaders.io. No workspaces are shared with you yet.',
      ),
    );
  });

  it('says a sign-in was made again for a listed server repaired while nobody watched', async () => {
    const record = await createBackend({ url: 'wss://team.openheaders.io', authToken: 'oh_old' });
    await updateBackend(record.id, { enabled: true });
    mount();
    setRowSurfaceMounted(true);
    beginRepair(record.id);
    await waitFor(() => expect(getRowInProgress().row).toMatchObject({ phase: 'answered', ending: 'forbidden' }));
    setRowSurfaceMounted(false);
    connectRowWithToken('oh_token');
    await waitFor(() => expect(getRowInProgress().landings).toHaveLength(1));
    expect(getBackends()).toMatchObject([{ id: record.id, authToken: 'oh_token' }]);
    await waitFor(() => expect(document.body.textContent).toContain('Signed in to team.openheaders.io again.'));
    expect(document.body.textContent).not.toContain('Connected to team.openheaders.io');
  });

  it('says a changed address is connected once its wire opened there while nobody watched', async () => {
    const record = await createBackend({ url: 'wss://team.openheaders.io', authToken: 'oh_token' });
    await updateBackend(record.id, { enabled: true, lastConnectedAt: '2026-11-29T10:00:00.000Z' });
    mount();
    beginAddressChange(record.id);
    setRowText('https://acme.openheaders.io');
    submitRow();
    await waitFor(() => expect(getRowInProgress().row).toMatchObject({ answer: { kind: 'same' } }));
    submitRow();
    await waitFor(() => expect(getBackends()[0].url).toBe('wss://acme.openheaders.io'));
    expect(document.body.textContent).not.toContain('Connected at the new address.');

    await updateBackend(record.id, { lastConnectedAt: '2026-11-29T10:05:00.000Z' });
    await waitFor(() => expect(document.body.textContent).toContain('Connected at the new address.'));
  });

  it('names the desktop app, not its address, for a landing nobody watched', async () => {
    registerCapability('nmAutoPair', async () => ({ ok: true, token: 'nm_session', browser: 'chrome' }));
    mount();
    beginDesktopRow();
    await waitFor(() => expect(getRowInProgress().landings).toHaveLength(1));
    await waitFor(() => expect(document.body.textContent).toContain('Connected to the desktop app.'));
    expect(document.body.textContent).not.toContain('127.0.0.1');
  });

  it('says the desktop app did not answer while the Sync page is away', async () => {
    registerCapability('nmAutoPair', async () => ({ ok: false, reason: 'unreachable' }));
    mount();
    beginDesktopRow();
    await waitFor(() =>
      expect(document.body.textContent).toContain('The desktop app did not answer, or could not verify this browser.'),
    );
  });
});
