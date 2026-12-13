// @vitest-environment jsdom
/**
 * A tab bound to a workspace the server did not accept moves to the
 * person's own copy of it. Pins:
 *   - told the copy's record, a tab bound to the refused workspace is
 *     bound to the copy;
 *   - a tab bound to another workspace, and a tab bound to none, stay;
 *   - a record that holds no kept copy moves no tab, and neither does
 *     the copy of another workspace.
 */

import {
  EXTENSION_WORKSPACE_ENTITY_TYPE,
  EXTENSION_WORKSPACE_ID,
  EXTENSION_WORKSPACES_SET_PATH,
  type MutationBody,
  type MutationEnvelope,
  NOT_ACCEPTED_ENTITY_TYPE,
  NOT_ACCEPTED_ENTRIES_PATH,
  NOT_ACCEPTED_ID,
  type NotAcceptedEntry,
  REQUEST_ENTITY_TYPE,
} from '@openheaders/core/sync';
import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { mockSubscribe } = vi.hoisted(() => ({ mockSubscribe: vi.fn() }));

vi.mock('@openheaders/core/bridge', async (importActual) => ({
  ...(await importActual<typeof import('@openheaders/core/bridge')>()),
  hostBridge: {
    call: vi.fn(),
    subscribe: mockSubscribe,
    broadcast: vi.fn(),
    presence: vi.fn(),
  },
}));

vi.mock('@utils/logger', () => ({
  logger: { info: vi.fn(), debug: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import type { SyncBroadcastPayload } from '@openheaders/ui/context';
import type { WorkspaceSlice } from '@openheaders/ui/shared/editing-scope-view-state';
import { useFollowKeptCopy } from '@openheaders/ui/workbench/hooks/useFollowKeptCopy';
import { readWorkspaceFallThrough, type WorkbenchWorkspaceData } from '@openheaders/ui/workbench/hooks/useToolLayout';

const JOHN = '01900000-0000-7000-8000-0000000000e1';
const REFUSED = 'ws-payments';
const COPY = 'ws-payments-copy';
const TEAM = 'ws-team';

interface TabState {
  workspace: WorkspaceSlice<WorkbenchWorkspaceData> | null;
}

let minted = 0;

/** A write John Doe made in the workbench of this host. */
function write(workspaceId: string, body: MutationBody): MutationEnvelope {
  minted += 1;
  return {
    mutationId: `m-${minted}`,
    hlc: { physicalMs: minted, logical: 0, nodeId: 'workbench-john' },
    origin: { surfaceId: 'workbench', deviceId: 'device-john', userId: JOHN },
    workspaceId,
    orgId: 'org-test',
    mutatorVersion: 1,
    body,
  };
}

const slotAdded = (workspaceId: string): MutationBody => ({
  kind: 'addToSet',
  type: EXTENSION_WORKSPACE_ENTITY_TYPE,
  id: EXTENSION_WORKSPACE_ID,
  path: EXTENSION_WORKSPACES_SET_PATH,
  itemId: workspaceId,
  item: { id: workspaceId, name: 'Payments API' },
});

/** The entry of a copy kept from `refused`, as the copy's record holds it. */
const keptCopyOf = (refused: string, copy: string): NotAcceptedEntry => ({
  itemType: EXTENSION_WORKSPACE_ENTITY_TYPE,
  itemId: copy,
  name: 'Payments API',
  writes: [write('__global__', slotAdded(refused))],
  refusedAt: 5_000,
  keptAsCopy: true,
});

const keptRename = (workspaceId: string): NotAcceptedEntry => ({
  itemType: REQUEST_ENTITY_TYPE,
  itemId: 'req-login',
  name: 'Sign in',
  writes: [
    write(workspaceId, {
      kind: 'setField',
      type: REQUEST_ENTITY_TYPE,
      id: 'req-login',
      path: 'name',
      value: 'Sign in',
    }),
  ],
  refusedAt: 1_000,
});

const broadcastHandlers = new Set<(event: SyncBroadcastPayload) => void>();

/** The host tells a workspace's record, as after a write of it. */
function hostTells(workspaceId: string, entries: NotAcceptedEntry[]): void {
  const envelope = write(workspaceId, {
    kind: 'removeFromSet',
    type: NOT_ACCEPTED_ENTITY_TYPE,
    id: NOT_ACCEPTED_ID,
    path: NOT_ACCEPTED_ENTRIES_PATH,
    itemId: 'told',
  });
  for (const handler of broadcastHandlers) {
    handler({ envelope, outcome: { status: 'applied' }, notAcceptedPostState: { entries } });
  }
}

let tab: TabState;
let persisted: number;

/** A tab bound to `workspaceId`, its view state written as the workbench writes it. */
async function open(workspaceId: string | null): Promise<void> {
  tab = {
    workspace: workspaceId === null ? null : { workspaceId, data: await readWorkspaceFallThrough(workspaceId) },
  };
  renderHook(() =>
    useFollowKeptCopy<TabState>({
      initial: tab,
      onPersist: (update) => {
        persisted += 1;
        tab = update(tab);
      },
    }),
  );
}

/** Long enough for a rebind that was started to land. */
const settled = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 20));

beforeEach(() => {
  persisted = 0;
  mockSubscribe.mockReset();
  mockSubscribe.mockImplementation((type: string, handler: (event: SyncBroadcastPayload) => void) => {
    if (type !== 'syncBroadcast') return () => undefined;
    broadcastHandlers.add(handler);
    return () => broadcastHandlers.delete(handler);
  });
});

afterEach(() => {
  broadcastHandlers.clear();
});

describe('a tab bound to a workspace the server did not accept', () => {
  it("is bound to the copy once the copy's record is told", async () => {
    await open(REFUSED);

    hostTells(COPY, [keptCopyOf(REFUSED, COPY)]);

    await waitFor(() => expect(tab.workspace?.workspaceId).toBe(COPY));
  });

  it('is bound once, however many times the record is told', async () => {
    await open(REFUSED);

    hostTells(COPY, [keptCopyOf(REFUSED, COPY)]);
    await waitFor(() => expect(tab.workspace?.workspaceId).toBe(COPY));
    hostTells(COPY, [keptCopyOf(REFUSED, COPY), keptRename(COPY)]);
    await settled();

    expect(tab.workspace?.workspaceId).toBe(COPY);
  });
});

describe('every other tab stays where it is', () => {
  it('one bound to another workspace', async () => {
    await open(TEAM);

    hostTells(COPY, [keptCopyOf(REFUSED, COPY)]);
    await settled();

    expect(tab.workspace?.workspaceId).toBe(TEAM);
    expect(persisted).toBe(0);
  });

  it('one bound to no workspace', async () => {
    await open(null);

    hostTells(COPY, [keptCopyOf(REFUSED, COPY)]);
    await settled();

    expect(tab.workspace).toBeNull();
    expect(persisted).toBe(0);
  });

  it('one whose workspace had a change refused, with no copy kept', async () => {
    await open(REFUSED);

    hostTells(REFUSED, [keptRename(REFUSED)]);
    await settled();

    expect(tab.workspace?.workspaceId).toBe(REFUSED);
    expect(persisted).toBe(0);
  });
});
