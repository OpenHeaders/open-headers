// @vitest-environment jsdom
/**
 * Settings › Backend › the offline fallback order — the workspace's
 * ranked hosts, with the two writes that land at once: a drag that
 * ranks the list anew and a host's Remove.
 *
 * Pins:
 *   - the row asks what is held on the workspace it writes to, the
 *     active one;
 *   - who holds everything has a grip and a Remove on every host, and
 *     so has who holds the one act both presses ask;
 *   - a read-only member keeps the ranked list, with no grip and no
 *     Remove.
 */

import '../../helpers/resize-observer';
import '@openheaders/ui/workbench/settings/categories';
import '@openheaders/ui/workbench/settings/schema/backend';
import type { LiveFallbackPriorityMember } from '@openheaders/core/types';
import OfflineFallbackOrderRow from '@openheaders/ui/workbench/settings/components/offline-fallback-order-row';
import { getDef } from '@openheaders/ui/workbench/settings/registry';
import type { DictStorage, SettingScope } from '@openheaders/ui/workbench/settings/storage/adapter';
import {
  __resetStoreForTests,
  configureSettingsStorage,
  initSettingsStore,
} from '@openheaders/ui/workbench/settings/store';
import { cleanup, render, screen } from '@testing-library/react';
import { App } from 'antd';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { A_PERSON_WHO_HOLDS_EVERYTHING, A_PERSON_WHO_ONLY_READS, aPersonWhoHolds } from '../../helpers/held-acts';

const { mockHeldActs } = vi.hoisted(() => ({ mockHeldActs: vi.fn() }));

const ACTIVE_WORKSPACE = 'ws-active';
const HOSTS: LiveFallbackPriorityMember[] = [
  { principalId: 'host-first', order: 0, label: 'John Doe’s browser' },
  { principalId: 'host-second', order: 1, label: 'John Doe’s laptop' },
];

vi.mock('@openheaders/ui/shared/permissions/useHeldActs', () => ({
  useHeldActs: (workspaceId: string | null) => mockHeldActs(workspaceId),
}));

vi.mock('@openheaders/ui/shared/hooks/readers/useActiveWorkspaceId', () => ({
  useActiveWorkspaceId: () => ACTIVE_WORKSPACE,
}));

vi.mock('@openheaders/ui/shared/hooks/useIdentitySnapshot', () => ({
  useIdentitySnapshot: () => ({ principal: { id: 'host-first' } }),
}));

vi.mock('@openheaders/ui/context', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@openheaders/ui/context')>()),
  getLiveFallbackPrioritySyncMirrorForWorkspace: () => ({
    orderedMembers: () => HOSTS,
    hydrated: Promise.resolve(),
    subscribeMirror: () => () => {},
  }),
}));

class NoopDictStorage implements DictStorage {
  async load(_scope: SettingScope): Promise<Record<string, unknown>> {
    return {};
  }
  async save(): Promise<void> {}
  subscribe(): () => void {
    return () => {};
  }
}

async function renderRow(): Promise<void> {
  const def = getDef('backend.offlineFallbackOrder');
  if (!def) throw new Error('backend.offlineFallbackOrder not registered');
  render(
    <App>
      <OfflineFallbackOrderRow def={def} />
    </App>,
  );
  await screen.findByText('John Doe’s laptop');
}

const grips = (): HTMLElement[] => screen.queryAllByRole('button', { name: 'Drag to reorder' });
const removes = (): HTMLElement[] => screen.queryAllByRole('button', { name: 'Remove' });

beforeEach(async () => {
  mockHeldActs.mockReset();
  mockHeldActs.mockReturnValue(A_PERSON_WHO_HOLDS_EVERYTHING);
  __resetStoreForTests();
  configureSettingsStorage(new NoopDictStorage());
  await initSettingsStore();
});

afterEach(() => {
  cleanup();
  __resetStoreForTests();
});

describe('the offline fallback order, by what the person holds', () => {
  it('asks what is held on the workspace the row writes to', async () => {
    await renderRow();

    expect(mockHeldActs).toHaveBeenCalledWith(ACTIVE_WORKSPACE);
  });

  it('who holds everything has a grip and a Remove on every host', async () => {
    await renderRow();

    expect(grips()).toHaveLength(2);
    expect(removes()).toHaveLength(2);
  });

  it('a read-only member keeps the ranked list, with no grip and no Remove', async () => {
    mockHeldActs.mockReturnValue(A_PERSON_WHO_ONLY_READS);
    await renderRow();

    expect(screen.getByText('John Doe’s browser')).toBeTruthy();
    expect(screen.getByText('John Doe’s laptop')).toBeTruthy();
    expect(screen.getByText('1')).toBeTruthy();
    expect(screen.getByText('2')).toBeTruthy();
    expect(screen.getByText('This browser')).toBeTruthy();
    expect(grips()).toHaveLength(0);
    expect(removes()).toHaveLength(0);
  });

  it('who holds the one act both presses ask has both', async () => {
    mockHeldActs.mockReturnValue(aPersonWhoHolds(['workspace:read', 'workflow:run']));
    await renderRow();

    expect(grips()).toHaveLength(2);
    expect(removes()).toHaveLength(2);
  });
});
