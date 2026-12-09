/**
 * The door on a member's own host, against a real sync service: the
 * writes no page sends. A store's write made at a press is refused for a
 * read-only member with the act named, and taken for an editor; the
 * writes the host makes on its own — a value a run refreshed, a draft
 * variable a run produced, the host's row in the fallback ranking — land
 * on that member's workspace all the same, each said as the host's.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@utils/logger', () => ({
  logger: { info: vi.fn(), debug: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

// The ranking is joined only where a workflow of the workspace runs on one host at a time; that rule is not
// this suite's, so the workspace is said to hold one.
vi.mock('@openheaders/oracle/live/execution-policy-resolver', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@openheaders/oracle/live/execution-policy-resolver')>()),
  workspaceHoldsExclusiveFallbackSeed: () => true,
}));

import {
  clearIdentitySnapshot,
  ensureSyntheticIdentity,
  installIdentitySnapshot,
  type WorkspaceAct,
} from '@openheaders/core/identity';
import type { SyntheticIdentityRecord } from '@openheaders/core/types';
import {
  getFallbackPriorityForWorkspace,
  maybeEnlistSelfInFallbackPriority,
} from '@openheaders/oracle/live/fallback-priority-store';
import { putWorkflowRunCache } from '@openheaders/oracle/live/live-cache-store';
import * as liveValueStore from '@openheaders/oracle/live/live-value-store';
import * as liveVarStore from '@openheaders/oracle/live/live-variable-store';
import { setOracleHostHooks } from '@openheaders/oracle/sync';
import {
  __initSyncServiceForTests,
  dispose as disposeSyncService,
  getOracleForCurrentWorkspace,
} from '@openheaders/oracle/sync/service';
import { installBackingStorage } from '../../helpers/chrome-storage-backing';

const WS = 'ws-1';
const WORKFLOW = 'wflowaa1';
const READS: readonly WorkspaceAct[] = ['workspace:read'];
const EDITS: readonly WorkspaceAct[] = [...READS, 'workflow:create', 'workflow:update'];

const A_VARIABLE = { name: 'accessToken', workflowUid: WORKFLOW, stepId: 'signIn', captureName: 'token' };

let person: SyntheticIdentityRecord;

/** The team's server said the host's own person holds exactly `acts` on the workspace. */
function seat(acts: readonly WorkspaceAct[]): void {
  const held: ReadonlySet<WorkspaceAct> = new Set(acts);
  installIdentitySnapshot({ record: person, wras: [], saidActsByWorkspaceId: new Map([[WS, held]]) });
}

const stored = (uid: string) => liveVarStore.getLiveVariables().find((variable) => variable.uid === uid);

function theEnginesApply() {
  const engine = getOracleForCurrentWorkspace();
  if (!engine) throw new Error('no engine for the workspace');
  return vi.spyOn(engine, 'apply');
}

beforeEach(async () => {
  installBackingStorage();
  person = await ensureSyntheticIdentity({ hostKind: 'browser', now: '2026-12-08T00:00:00.000Z' });
  liveVarStore.__resetForTests();
  setOracleHostHooks({ getActiveWorkspaceId: () => WS });
  __initSyncServiceForTests(WS);
  await liveVarStore.hydrateFromStorage();
  await liveVarStore.bridgeLiveVariableSyncEngine();
});

afterEach(() => {
  liveValueStore.__resetForTests();
  disposeSyncService();
  vi.restoreAllMocks();
  setOracleHostHooks({});
  clearIdentitySnapshot();
});

describe("a store's write, made at a press with no page behind it", () => {
  it('is refused for a read-only member with the act named, and nothing is stored', async () => {
    seat(READS);

    await expect(liveVarStore.createLiveVariable(A_VARIABLE)).rejects.toThrow(
      `permission denied: workflow:create on ${WS} (insufficient-workspace-role)`,
    );
    expect(liveVarStore.getLiveVariables()).toEqual([]);
  });

  it('is taken for an editor', async () => {
    seat(EDITS);

    const created = await liveVarStore.createLiveVariable(A_VARIABLE);

    expect(stored(created.uid)).toMatchObject({ name: 'accessToken' });
  });
});

describe("the host's own writes, on a read-only member's workspace", () => {
  it('publishes a draft variable a run produced a value for', async () => {
    seat(EDITS);
    const draft = await liveVarStore.createLiveVariable(A_VARIABLE);
    expect(stored(draft.uid)?.published).toBeFalsy();
    seat(READS);
    const apply = theEnginesApply();

    await liveVarStore.publishLiveVariablesProducedByRun(WS, WORKFLOW, { signIn: { token: 'fresh' } });

    expect(apply).toHaveBeenLastCalledWith(expect.anything(), 'host');
    expect(stored(draft.uid)?.published).toBe(true);
  });

  it('keeps a value a run refreshed', async () => {
    seat(READS);
    await liveValueStore.bridgeLiveValueSyncEngine();
    const apply = theEnginesApply();

    await putWorkflowRunCache(
      {
        workflowUid: WORKFLOW,
        environmentId: null,
        stepCaptures: { signIn: { token: 'fresh' } },
        stepResponseBytes: { signIn: 42 },
        extractedAt: 1000,
        expiresAt: 5000,
      },
      WS,
    );

    await vi.waitFor(() => expect(apply).toHaveBeenCalledTimes(1));
    expect(apply).toHaveBeenLastCalledWith(expect.anything(), 'host');
    expect(await apply.mock.results[0]?.value).toMatchObject({ ok: true });
  });

  it("joins the fallback ranking with the host's own row", async () => {
    seat(READS);
    const apply = theEnginesApply();

    expect(await maybeEnlistSelfInFallbackPriority(WS, 'Chrome on macOS')).toBe(true);

    expect(apply).toHaveBeenLastCalledWith(expect.anything(), 'host');
    expect(getFallbackPriorityForWorkspace(WS)).toEqual([person.principal.id]);
  });
});
