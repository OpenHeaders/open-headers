/**
 * A page's identity mirror kept by one feed — `subscribePageIdentityMirror`
 * under `useIdentitySnapshot`, over the page's own storage adapter.
 *
 * Pins:
 *   - however many readers a page mounts, the mirror is filled from
 *     storage once;
 *   - a reader follows a replace of the mirror it did not ask for;
 *   - a changed identity slot fills the mirror once more, whoever wrote
 *     it, and an Org joined elsewhere reaches every reader;
 *   - the last reader's leaving ends the feed, and a new reader starts it
 *     again.
 */

import { clearIdentitySnapshot, ensureSyntheticIdentity, installIdentitySnapshot } from '@openheaders/core/identity';
import { hostStorage, OH } from '@openheaders/core/storage';
import type { BackendConnection, Org, SyntheticIdentityRecord } from '@openheaders/core/types';
import { useIdentitySnapshot } from '@openheaders/ui/shared/hooks/useIdentitySnapshot';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import type { FC, ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from 'vitest';
import { extensionStorage } from '@/host/extension-storage';
import { installBackingStorage, readStorage, seedSensitiveStorage } from '../../helpers/chrome-storage-backing';

const NOW = '2026-12-02T00:00:00.000Z';
const READERS = 20;

const TEAM_ORG: Org = {
  id: '01900000-0000-7000-8000-0000000000bb',
  name: 'openheaders.io',
  hostKind: 'daemon',
  isPrivate: false,
};
const TEAM_SERVER: BackendConnection = {
  id: '01900000-0000-7000-8000-00000000aaaa',
  label: '',
  url: 'wss://team.openheaders.io',
  authToken: '',
  autoConnect: true,
  enabled: true,
  addedAt: NOW,
  lastConnectedAt: null,
};

/** What a reader draws: the names of the Orgs on its copy of the mirror. */
const Reader: FC = () => {
  const snapshot = useIdentitySnapshot();
  return <span>{snapshot ? [...snapshot.orgs.values()].map((org) => org.name).join(' + ') : 'no identity'}</span>;
};

function readers(count: number): ReactElement {
  return (
    <>
      {Array.from({ length: count }, (_, index) => (
        <Reader key={index} />
      ))}
    </>
  );
}

function renamed(record: SyntheticIdentityRecord, name: string): SyntheticIdentityRecord {
  return { ...record, org: { ...record.org, name } };
}

let record: SyntheticIdentityRecord;
let storageReads: MockInstance<typeof extensionStorage.get>;

/** How many times the mirror was filled from storage: a fill reads the person's record once. */
function fills(): number {
  return storageReads.mock.calls.filter(([spec]) => spec.key === OH.syntheticIdentity.key).length;
}

/** Let a slot's change, and the fill it may start, run to their end. */
async function settled(): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
}

beforeEach(async () => {
  installBackingStorage();
  clearIdentitySnapshot();
  record = await ensureSyntheticIdentity({ hostKind: 'browser', orgName: 'Chrome', now: NOW });
  storageReads = vi.spyOn(extensionStorage, 'get');
});

afterEach(() => {
  cleanup();
  storageReads.mockRestore();
  clearIdentitySnapshot();
});

describe("a page's identity mirror", () => {
  it('is filled from storage once, however many readers the page mounts', async () => {
    render(readers(READERS));

    await waitFor(() => expect(screen.getAllByText('Chrome')).toHaveLength(READERS));
    await settled();
    expect(fills()).toBe(1);
  });

  it('is followed by a reader through a replace the reader did not ask for', async () => {
    render(readers(1));
    await waitFor(() => expect(screen.getByText('Chrome')).toBeTruthy());
    await settled();
    const before = fills();

    act(() => {
      installIdentitySnapshot({ record: renamed(record, 'Work browser'), wras: [] });
    });

    expect(screen.getByText('Work browser')).toBeTruthy();
    expect(fills()).toBe(before);
  });

  it("is filled once more when the person's record changes in storage, whoever wrote it", async () => {
    render(readers(READERS));
    await waitFor(() => expect(screen.getAllByText('Chrome')).toHaveLength(READERS));
    await settled();
    const before = fills();

    await act(async () => {
      await hostStorage.set(OH.syntheticIdentity, renamed(record, 'Work browser'));
    });

    await waitFor(() => expect(screen.getAllByText('Work browser')).toHaveLength(READERS));
    await settled();
    expect(fills() - before).toBe(1);
  });

  it('carries an Org joined elsewhere to every reader', async () => {
    await seedSensitiveStorage(OH.backends.key, [TEAM_SERVER]);
    render(readers(READERS));
    await waitFor(() => expect(screen.getAllByText('Chrome')).toHaveLength(READERS));
    await settled();
    const before = fills();

    await act(async () => {
      await hostStorage.set(OH.joinedOrgs, [{ org: TEAM_ORG, backendId: TEAM_SERVER.id }]);
    });

    await waitFor(() => expect(screen.getAllByText('openheaders.io + Chrome')).toHaveLength(READERS));
    await settled();
    expect(fills() - before).toBe(1);
  });

  it("ends with its last reader's leaving and starts again with a new reader", async () => {
    const mounted = render(readers(READERS));
    await waitFor(() => expect(screen.getAllByText('Chrome')).toHaveLength(READERS));
    await settled();
    mounted.unmount();
    const before = fills();

    await hostStorage.set(OH.syntheticIdentity, renamed(record, 'Work browser'));
    await settled();

    expect(readStorage<SyntheticIdentityRecord>(OH.syntheticIdentity.key)?.org.name).toBe('Work browser');
    expect(fills() - before).toBe(0);

    render(readers(1));

    await waitFor(() => expect(screen.getByText('Work browser')).toBeTruthy());
    await settled();
    expect(fills() - before).toBe(1);
  });
});
