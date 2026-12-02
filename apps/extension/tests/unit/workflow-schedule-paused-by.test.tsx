/**
 * Who paused a workflow's schedule, as a surface reads it (the workflow
 * runs plan, Decisions log, S58, S62 and S84): the person the pause's
 * own write names, by the name the workspace's people record gives
 * them. Read off the page's real mirrors — only the bridge is stubbed —
 * so the row's authors and the record meet here as they do on a page.
 */

import type { SyncLiveWorkflowPostState, SyncPeoplePostState } from '@openheaders/core/protocol';
import {
  LIVE_WORKFLOW_ENTITY_TYPE,
  type MutationEnvelope,
  type MutatorOutcome,
  PEOPLE_ENTITY_TYPE,
  type RowAuthors,
} from '@openheaders/core/sync';
import type { LiveWorkflow, Person } from '@openheaders/core/types';
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { mockSubscribe, mockCall } = vi.hoisted(() => ({
  mockSubscribe: vi.fn(),
  mockCall: vi.fn(),
}));

vi.mock('@openheaders/core/bridge', async (importActual) => ({
  ...(await importActual<typeof import('@openheaders/core/bridge')>()),
  hostBridge: {
    call: mockCall,
    subscribe: mockSubscribe,
    broadcast: vi.fn(),
    presence: vi.fn(),
  },
}));

vi.mock('@utils/logger', () => ({
  logger: { info: vi.fn(), debug: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import {
  disposeAllLiveWorkflowSyncMirrors,
  disposeAllPeopleSyncMirrors,
  getLiveWorkflowSyncMirrorForWorkspace,
  type SyncBroadcastPayload,
} from '@openheaders/ui/context';
import { useSchedulePausedBy } from '@openheaders/ui/workbench/components/live/use-schedule-paused-by';

type Handler = (event: SyncBroadcastPayload) => void;

const WS = 'ws-paused-by';
const john: Person = { id: '01900000-0000-7000-8000-0000000000e1', name: 'John Doe', kind: 'user' };
const jane: Person = { id: '01900000-0000-7000-8000-0000000000e2', name: 'Jane Doe', kind: 'user' };

const workflow: LiveWorkflow = {
  schemaVersion: 5,
  uid: 'wftoken1',
  path: 'live-workflows/token-wftoken1',
  name: 'Token',
  enabled: true,
  refresh: { kind: 'interval', seconds: 300 },
  steps: [{ uid: 'stplogin', id: 'login', requestUid: 'reqlogin', captures: [] }],
  schedulePausedAt: 1_733_133_600_000,
};

const pausedBy = (userId: string): RowAuthors => ({ by: john.id, except: { schedulePausedAt: userId } });
const people = (rows: Person[]): SyncPeoplePostState => ({ people: { schemaVersion: 5, rows } });

const handlers = new Set<Handler>();
let workflowRows: SyncLiveWorkflowPostState[] = [];
let peopleRows: SyncPeoplePostState[] = [];

function envelopeOf(type: string, id: string): MutationEnvelope {
  return {
    mutationId: `m-${Math.random()}`,
    hlc: { physicalMs: 1, logical: 0, nodeId: 'n' },
    origin: { surfaceId: 's', deviceId: 'd' },
    workspaceId: WS,
    orgId: 'org-test',
    mutatorVersion: 1,
    body: { kind: 'setField', type, id, path: 'x', value: 1 },
  };
}

const applied: MutatorOutcome = { status: 'applied' };

function broadcast(event: SyncBroadcastPayload): void {
  act(() => {
    for (const handler of handlers) handler(event);
  });
}

beforeEach(() => {
  handlers.clear();
  workflowRows = [];
  peopleRows = [];
  mockSubscribe.mockReset();
  mockSubscribe.mockImplementation((type: string, handler: Handler) => {
    if (type !== 'syncBroadcast') return () => undefined;
    handlers.add(handler);
    return () => handlers.delete(handler);
  });
  mockCall.mockReset();
  mockCall.mockImplementation(async (type: string) => {
    if (type === 'oh.sync.snapshotLiveWorkflows') return { entries: workflowRows };
    if (type === 'oh.sync.snapshotPeople') return { entries: peopleRows };
    throw new Error(`unexpected call ${type}`);
  });
});

afterEach(() => {
  disposeAllLiveWorkflowSyncMirrors();
  disposeAllPeopleSyncMirrors();
  vi.restoreAllMocks();
});

describe('who paused a workflow’s schedule', () => {
  it('is the person the pause names, by the name the people record gives them', async () => {
    workflowRows = [{ workflow, authors: pausedBy(jane.id) }];
    peopleRows = [people([john, jane])];

    const { result } = renderHook(() => useSchedulePausedBy(WS, workflow.uid));

    expect(result.current).toBeUndefined();
    await waitFor(() => expect(result.current).toBe('Jane Doe'));
  });

  it('follows the pause: another person’s pause arriving names them', async () => {
    workflowRows = [{ workflow, authors: pausedBy(jane.id) }];
    peopleRows = [people([john, jane])];
    const { result } = renderHook(() => useSchedulePausedBy(WS, workflow.uid));
    await waitFor(() => expect(result.current).toBe('Jane Doe'));

    broadcast({
      envelope: envelopeOf(LIVE_WORKFLOW_ENTITY_TYPE, workflow.uid),
      outcome: applied,
      liveWorkflowPostState: { workflow, authors: { by: john.id } },
    });

    expect(result.current).toBe('John Doe');
  });

  it('is nobody where the pause names nobody, and the people record is not asked for', async () => {
    workflowRows = [{ workflow }];
    peopleRows = [people([john, jane])];

    const { result } = renderHook(() => useSchedulePausedBy(WS, workflow.uid));
    await act(async () => {
      await getLiveWorkflowSyncMirrorForWorkspace(WS).hydrated;
    });

    expect(result.current).toBeUndefined();
    expect(mockCall).not.toHaveBeenCalledWith('oh.sync.snapshotPeople', expect.anything());
  });

  it('is nobody for a person the record holds no row for, until it holds one', async () => {
    workflowRows = [{ workflow, authors: pausedBy(jane.id) }];
    peopleRows = [people([john])];
    const { result } = renderHook(() => useSchedulePausedBy(WS, workflow.uid));
    await waitFor(() => expect(mockCall).toHaveBeenCalledWith('oh.sync.snapshotPeople', { workspaceId: WS }));
    expect(result.current).toBeUndefined();

    broadcast({
      envelope: envelopeOf(PEOPLE_ENTITY_TYPE, 'people'),
      outcome: applied,
      peoplePostState: people([john, jane]),
    });

    expect(result.current).toBe('Jane Doe');
  });

  it('is nobody, and asks for nothing, where no workspace is shown or no workflow is asked', () => {
    const noWorkspace = renderHook(() => useSchedulePausedBy(null, workflow.uid));
    const noWorkflow = renderHook(() => useSchedulePausedBy(WS, undefined));

    expect(noWorkspace.result.current).toBeUndefined();
    expect(noWorkflow.result.current).toBeUndefined();
    expect(mockCall).not.toHaveBeenCalled();
  });
});
