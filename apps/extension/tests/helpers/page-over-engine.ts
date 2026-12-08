/**
 * Test fixture — a page whose bridge reaches a real engine in the same
 * process: the engine's own dispatcher and gate answer the page's calls,
 * and what the engine commits reaches the page's mirrors as the worker's
 * broadcast does.
 *
 * A suite mocks the bridge module over a {@link PageBridge} it hoists,
 * then connects it here. The person is seated by what they hold on the
 * one workspace: the engine's gate and the page's read judge the same
 * snapshot, as on a page that shares its host's realm.
 *
 * The workspace list sits above the one workspace, in an engine of its
 * own that the page follows through its own mirror. A press on a row of
 * the list names its workspace; the person is then seated there too, and
 * only reads every other listed workspace.
 */

import {
  actsOfBatch,
  type BatchJudgement,
  clearIdentitySnapshot,
  ensureSyntheticIdentity,
  installIdentitySnapshot,
  type PriorOfWrite,
  type WorkspaceAct,
} from '@openheaders/core/identity';
import {
  advanceHlc,
  EXTENSION_WORKSPACE_GLOBAL_SCOPE,
  initialHlc,
  type MutationBatch,
  type MutatorContext,
} from '@openheaders/core/sync';
import type { SyntheticIdentityRecord } from '@openheaders/core/types';
import { dispatchSyncRpc } from '@openheaders/oracle/rpc';
import { setOracleHostHooks } from '@openheaders/oracle/sync';
import { priorHeldBy } from '@openheaders/oracle/sync/door/prior';
import {
  __initGlobalSyncServiceForTests,
  disposeGlobal,
  getGlobalOracle,
} from '@openheaders/oracle/sync/global-service';
import { __initSyncServiceForTests, dispose as disposeSyncService } from '@openheaders/oracle/sync/service';
import { getOracleForWorkspace } from '@openheaders/oracle/sync/service/accessors';
import {
  createExtensionWorkspaceSyncMirror,
  type ExtensionWorkspaceSyncMirror,
  type RendererContextHandle,
} from '@openheaders/ui/context';
import { installBackingStorage } from './chrome-storage-backing';

/** What a suite hoists and mocks the bridge module over. */
export interface PageBridge {
  route: (type: string, payload: unknown) => Promise<unknown>;
  subscribers: Map<string, Array<(payload: unknown) => void>>;
}

/**
 * One batch the page sent: what core's mapping says it asks, judged on what the engine held as it arrived,
 * and the engine's answer — whether it was applied, and the answer whole.
 */
export interface SentBatch {
  batch: MutationBatch;
  asks: BatchJudgement;
  applied: boolean;
  response: unknown;
}

/** The workspace list above the one workspace, as the page holds it. */
export interface ListOverEngine {
  /** The page's own mirror of the list: the engine's snapshot, then each of its broadcasts. */
  mirror: ExtensionWorkspaceSyncMirror;
  /** What the list's write client is handed: the surface, a clock of the list's scope, the mirror. */
  writeOptions(): { surfaceId: string; context: RendererContextHandle; mirror: ExtensionWorkspaceSyncMirror };
  /** Name the listed workspace a press is made on: who is seated next holds their acts there too. */
  pressOn(workspaceId: string): void;
}

export interface PageOverEngine {
  workspaceId: string;
  list: ListOverEngine;
  /** Every batch the page sent since the last `forget`, in order. */
  sent: SentBatch[];
  forget(): void;
  /**
   * Seat the person as one who holds exactly `acts` on the workspace — and, once a press names a listed
   * workspace, on that one too, with only the read of every other listed workspace.
   */
  seat(acts: readonly WorkspaceAct[]): void;
  /** What a write client is handed: the workspace, the surface, a clock of its own. */
  writeOptions(): { workspaceId: string; surfaceId: string; context: RendererContextHandle };
  disconnect(): void;
}

const SEATED_AT = '2026-12-02T00:00:00.000Z';
const SURFACE = 'workbench';
const ONLY_THE_READ: ReadonlySet<WorkspaceAct> = new Set(['workspace:read']);

function clockFor(workspaceId: string): RendererContextHandle {
  const nodeId = `${SURFACE}-test`;
  let hlc = initialHlc(nodeId, 0);
  return {
    nodeId,
    surfaceId: SURFACE,
    workspaceId,
    peekHlc: () => hlc,
    next: (opts = {}) => {
      hlc = advanceHlc(hlc, hlc.physicalMs + 1, opts.observed);
      const ctx: MutatorContext = {
        workspaceId,
        hlc,
        surfaceId: opts.surfaceId ?? SURFACE,
        deviceId: nodeId,
        ...(opts.batchId ? { batchId: opts.batchId } : {}),
      };
      return ctx;
    },
  };
}

function isApply(payload: unknown): payload is { batch: MutationBatch } {
  return typeof payload === 'object' && payload !== null && 'batch' in payload;
}

const NOTHING_HELD: PriorOfWrite = { setMember: () => undefined };

/** What the engine a batch is applied by holds — the workspace's own, or the list's. */
function heldByItsEngine(batch: MutationBatch): PriorOfWrite {
  const scope = batch.mutations[0]?.workspaceId;
  if (scope === undefined) return NOTHING_HELD;
  const engine = scope === EXTENSION_WORKSPACE_GLOBAL_SCOPE ? getGlobalOracle() : getOracleForWorkspace(scope);
  return engine ? priorHeldBy(engine) : NOTHING_HELD;
}

function wasApplied(response: unknown): boolean {
  return typeof response === 'object' && response !== null && 'ok' in response && response.ok === true;
}

export async function connectPageToEngine(bridge: PageBridge, workspaceId: string): Promise<PageOverEngine> {
  installBackingStorage();
  const record: SyntheticIdentityRecord = await ensureSyntheticIdentity({ hostKind: 'browser', now: SEATED_AT });
  const sent: SentBatch[] = [];
  const context = clockFor(workspaceId);

  bridge.subscribers.clear();
  setOracleHostHooks({
    broadcastSyncEvent: (event) => {
      for (const handler of bridge.subscribers.get('syncBroadcast') ?? []) handler(event);
    },
  });
  __initSyncServiceForTests(workspaceId);
  __initGlobalSyncServiceForTests();
  const listContext = clockFor(EXTENSION_WORKSPACE_GLOBAL_SCOPE);
  let pressedOn: string | null = null;

  bridge.route = async (type, payload) => {
    const batch = type === 'oh.sync.apply' && isApply(payload) ? payload.batch : null;
    // Read before the engine takes the batch: a member the batch adds is not held yet, one it rewrites is.
    const asks = batch === null ? null : actsOfBatch(batch.mutations, heldByItsEngine(batch));
    const note = (applied: boolean, response: unknown): void => {
      if (batch !== null && asks !== null) sent.push({ batch, asks, applied, response });
    };
    // A batch the door refuses is the engine's answer; another channel's refusal is thrown, at the dispatch or by
    // the promise it hands back.
    try {
      const result = dispatchSyncRpc({ type, ...(typeof payload === 'object' && payload !== null ? payload : {}) });
      if (result === null) throw new Error(`${type} is not a channel the engine answers`);
      const response = result.kind === 'async' ? await result.promise : result.response;
      note(wasApplied(response), response);
      return response;
    } catch (refusal) {
      note(false, refusal instanceof Error ? refusal.message : refusal);
      throw refusal;
    }
  };

  // After the route: the mirror asks the engine for its snapshot as it is made.
  const listMirror = createExtensionWorkspaceSyncMirror();
  await listMirror.hydrated;

  return {
    workspaceId,
    list: {
      mirror: listMirror,
      writeOptions: () => ({ surfaceId: SURFACE, context: listContext, mirror: listMirror }),
      pressOn: (listedId) => {
        pressedOn = listedId;
      },
    },
    sent,
    forget: () => {
      sent.length = 0;
    },
    seat: (acts) => {
      const held: ReadonlySet<WorkspaceAct> = new Set(acts);
      const said = new Map([[workspaceId, held]]);
      if (pressedOn !== null) {
        for (const listed of listMirror.liveWorkspaces()) {
          said.set(listed.id, listed.id === pressedOn ? held : ONLY_THE_READ);
        }
      }
      installIdentitySnapshot({ record, wras: [], saidActsByWorkspaceId: said });
    },
    writeOptions: () => ({ workspaceId, surfaceId: SURFACE, context }),
    disconnect: () => {
      bridge.route = () => Promise.reject(new Error('no engine is connected'));
      listMirror.dispose();
      disposeGlobal();
      disposeSyncService();
      setOracleHostHooks({});
      clearIdentitySnapshot();
    },
  };
}
