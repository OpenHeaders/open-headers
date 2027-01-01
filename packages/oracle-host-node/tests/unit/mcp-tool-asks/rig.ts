/**
 * Test fixture — one host, one workspace and the server's own writing
 * tools over a real engine. The caller is the host's own person, seated
 * by what they hold on the workspace as where a back end speaks for it,
 * so a suite seats exactly a tool's list; the gate and the door judge
 * the same snapshot. The host is then that person's own device for the
 * workspace. A suite that needs somebody the host acts for — a member's
 * token — makes one.
 *
 * A call is made as the server makes it: the tool's gate, then its
 * handler. Every batch it sends is kept with what core's mapping says it
 * asks, judged on what the engine held as it arrived.
 *
 * The host's own parts the run tools are made from stand in here
 * ({@link aHostThatAnswers}): nothing leaves the process.
 */

import {
  actsOfBatch,
  type BatchJudgement,
  clearIdentitySnapshot,
  installIdentitySnapshot,
  WORKSPACE_ACTS,
  type WorkspaceAct,
} from '@openheaders/core/identity';
import { setHostLogger } from '@openheaders/core/logger';
import { setHostStorage } from '@openheaders/core/storage';
import { buildPutLiveValueBatch } from '@openheaders/core/sync-builders/mutations/live-value-mutations';
import { buildUpdateLiveVariableBatch } from '@openheaders/core/sync-builders/mutations/live-variable-mutations';
import { buildAddMockBatch } from '@openheaders/core/sync-builders/mutations/mock-mutations';
import type { WorkspaceRole } from '@openheaders/core/types';
import { runKey } from '@openheaders/oracle/live/live-cache-store';
import {
  __configureRateLimiterForTests,
  __resetRateLimiterForTests,
} from '@openheaders/oracle/live/request-exec/rate-limiter';
import type { RequestTransport } from '@openheaders/oracle/live/request-exec/transport';
import { priorHeldBy } from '@openheaders/oracle/sync/door/prior';
import {
  __initSyncServiceForTests,
  dispose as disposeSyncService,
  getOracleForWorkspace,
  nextSwMutatorContextForWorkspace,
  snapshotLiveVariablePostStates,
} from '@openheaders/oracle/sync/service';
import { vi } from 'vitest';
import { gateMcpToolCall, type McpPolicy } from '../../../src/mcp/policy';
import type { McpToolCallContext, McpToolDefinition } from '../../../src/mcp/registry';
import {
  createExecuteToolDefinitions,
  type McpExecuteToolDeps,
  type McpWorkflowRunArgs,
} from '../../../src/mcp/tools/execute-tools';
import { createImportToolDefinitions } from '../../../src/mcp/tools/import-tools';
import { createMockToolDefinitions, type McpMockToolDeps } from '../../../src/mcp/tools/mock-tools';
import { createRunToolDefinitions, type McpRunToolDeps } from '../../../src/mcp/tools/run-tools';
import { createRuntimeToolDefinitions } from '../../../src/mcp/tools/runtime-tools';
import { createTrafficToolDefinitions } from '../../../src/mcp/tools/traffic-tools';
import { createWorkflowControlToolDefinitions } from '../../../src/mcp/tools/workflow-control-tools';
import { createWriteToolDefinitions } from '../../../src/mcp/tools/write-tools';
import type { MockDoor } from '../../../src/mock';
import { createHostStorageFake } from '../_host-storage-fake';
import { makeMock } from '../_mock-fixtures';
import { anAgentOfAMember, signInTheOperator } from '../_operators-token';
import { aTapWithOneExchange } from './a-tap-with-one-exchange';

const EVERY_FAMILY_ON: McpPolicy = {
  enabledTiers: new Set(['read', 'observe', 'write', 'execute', 'secrets']),
  sendsForOtherDevices: false,
};

/** One batch a tool's call sent: what the mapping says it asks, and whether the engine applied it. */
export interface SentBatch {
  readonly asks: BatchJudgement;
  readonly applied: boolean;
}

export interface ToolAsksRig {
  readonly workspaceId: string;
  /** The token every call is made with unless another is named: it acts as the host's own person. */
  readonly caller: McpToolCallContext;
  /** Every batch the calls made through {@link ToolAsksRig.call} sent, in order. */
  readonly sent: readonly SentBatch[];
  /** Seat the host's own person as one who holds exactly `acts` on the workspace. */
  seat(acts: readonly WorkspaceAct[]): void;
  /** A second person of the host's directory holding `role` on the workspace, and a token that acts as them. */
  aMember(role: WorkspaceRole): Promise<McpToolCallContext>;
  /** A mock the workspace holds, written as the host writes — no tool makes one; its batch is not kept. Its uid. */
  aMock(): Promise<string>;
  /** Make what a call stands on, as who holds every act; its batches are not kept. */
  make(tool: string, args: Record<string, unknown>): Promise<unknown>;
  /** Call a tool as the server does: its gate, then its handler. */
  call(tool: string, args: Record<string, unknown>, as?: McpToolCallContext): Promise<unknown>;
  shutDown(): void;
}

/** The host's own parts the tools that send and run are made from, and its door for mocks. */
type HostParts = McpExecuteToolDeps & McpRunToolDeps & Pick<McpMockToolDeps, 'door'>;

/** Parts no call reaches: the tools as the server defines them, read for what their definitions say. */
const PARTS_NEVER_REACHED: HostParts = {
  transport: { send: () => Promise.reject(new Error('nothing is sent here')) },
  runWorkflow: () => Promise.reject(new Error('nothing is run here')),
  runSuite: () => Promise.reject(new Error('nothing is run here')),
  door: null,
};

/** The number of the one call {@link aDoorThatAnswers} has to open. */
export const A_CALL_A_MOCK_TOOK = 1;

/**
 * A door that takes every mock and opens no port: a Start is answered, a
 * Stop finds the mock running, and one call is there to open, whichever
 * mock is asked.
 */
function aDoorThatAnswers(): MockDoor {
  const row = {
    seq: A_CALL_A_MOCK_TOOK,
    at: 1,
    method: 'GET',
    path: '/notes',
    status: 200,
    routeUid: null,
    answerUid: null,
  };
  return {
    start: async (handed) => ({ ok: true, port: handed.mock.port, addresses: ['127.0.0.1'] }),
    update: () => true,
    refresh: () => true,
    compare: () => null,
    clear: () => true,
    stop: async () => true,
    list: () => [],
    listAll: () => [],
    handedBy: () => null,
    callCount: () => 1,
    calls: () => ({ startedAt: 1, calls: [row] }),
    callDetail: (_workspaceId, _mockUid, seq, view) =>
      seq === A_CALL_A_MOCK_TOOK
        ? {
            row,
            query: [],
            callHeaders: [],
            replyHeaders: [],
            bodies: view === 'raw' ? { call: '', reply: '[]' } : null,
          }
        : null,
    state: () => null,
    dispose: async () => {},
  };
}

/** The answer every send here gets — read as a token by an exchange, as a body by a request. */
const ANSWERED = JSON.stringify({ access_token: 'token-of-john-doe', token_type: 'Bearer', expires_in: 3600 });

const A_TRANSPORT_THAT_ANSWERS: RequestTransport = {
  send: async (request) => ({
    status: 200,
    statusText: 'OK',
    url: request.url,
    headers: [{ key: 'content-type', value: 'application/json' }],
    body: ANSWERED,
    bodyTruncated: false,
    bodyBytes: ANSWERED.length,
  }),
};

/**
 * What a workflow's run leaves when it ends, written as the host writes
 * it — the host's own writes, no person's: the value it captured, and
 * "published" on each draft variable that value brought live, each built
 * by one of core's builders. The pages' proof holds the Run press to the
 * same two.
 */
async function leaveWhatARunLeaves({ workspaceId, workflow, environmentId }: McpWorkflowRunArgs): Promise<void> {
  const engine = getOracleForWorkspace(workspaceId);
  if (!engine) throw new Error(`no engine for ${workspaceId}`);
  const next = () => {
    const context = nextSwMutatorContextForWorkspace(workspaceId, { surfaceId: 'sw' });
    if (!context) throw new Error(`no sequencer for ${workspaceId}`);
    return context;
  };
  const drafts = snapshotLiveVariablePostStates(workspaceId)
    .map((state) => state.liveVariable)
    .filter((variable) => variable.workflowUid === workflow.uid && variable.published !== true);
  const stepCaptures: Record<string, Record<string, string>> = {};
  for (const variable of drafts) {
    stepCaptures[variable.stepId] = { ...stepCaptures[variable.stepId], [variable.captureName]: 'captured by the run' };
  }
  const captured = buildPutLiveValueBatch(
    {
      runKey: runKey(workflow.uid, environmentId),
      value: { workflowUid: workflow.uid, environmentId, stepCaptures, extractedAt: 1, expiresAt: null },
    },
    next(),
  );
  await engine.apply(captured.batch, 'host');
  for (const variable of drafts) {
    await engine.apply(buildUpdateLiveVariableBatch(variable.uid, { published: true }, next()).batch, 'host');
  }
}

/**
 * The parts of a host that answers: a transport that answers every send
 * with the same words, a workflow's runner that leaves what a run
 * leaves, a loop over a collection's requests that reports each as
 * passed, and a door for mocks that opens no port. The host's own loop
 * sends over the node's own transport, and
 * writes — a token it renews — as the host: it is not run here.
 */
function aHostThatAnswers(): HostParts {
  return {
    door: aDoorThatAnswers(),
    transport: A_TRANSPORT_THAT_ANSWERS,
    runWorkflow: async (args) => {
      await leaveWhatARunLeaves(args);
      return { ok: true, skippedStepIds: [] };
    },
    runSuite: async ({ requests }) => ({
      scripts: { available: false },
      items: requests.map((request) => ({
        kind: 'request',
        uid: request.uid,
        name: request.name,
        status: 'passed',
      })),
    }),
  };
}

/** The tools of the families that write and run, as the server defines them over a host's parts. */
export function theWritingAndRunningTools(host: HostParts = PARTS_NEVER_REACHED): readonly McpToolDefinition[] {
  return [
    ...createWriteToolDefinitions(),
    ...createWorkflowControlToolDefinitions(),
    ...createMockToolDefinitions({ door: host.door, unmaskedCalls: () => true }),
    ...createImportToolDefinitions(),
    ...createRuntimeToolDefinitions(),
    ...createTrafficToolDefinitions({ tap: aTapWithOneExchange(), isObserveEnabled: () => true }),
    ...createExecuteToolDefinitions({ transport: host.transport, runWorkflow: host.runWorkflow }),
    ...createRunToolDefinitions({ runSuite: host.runSuite, runWorkflow: host.runWorkflow }),
  ];
}

export async function bootToolAsksRig(workspaceId: string): Promise<ToolAsksRig> {
  setHostLogger({ error() {}, warn() {}, info() {}, debug() {} });
  setHostStorage(createHostStorageFake());
  const operator = await signInTheOperator();
  const caller: McpToolCallContext = { tokenId: 'token-tool-asks', userId: operator.user.id, offDevice: false };
  __initSyncServiceForTests(workspaceId);
  // A suite makes more sends to one origin in a minute than a host's own renewals may.
  __resetRateLimiterForTests();
  __configureRateLimiterForTests({ maxConcurrent: 8, maxPerMinute: 1_000 });

  const engine = getOracleForWorkspace(workspaceId);
  if (!engine) throw new Error(`no engine for ${workspaceId}`);
  const sent: SentBatch[] = [];
  let kept = false;
  const apply = engine.apply.bind(engine);
  const spy = vi.spyOn(engine, 'apply').mockImplementation(async (batch, source) => {
    // Read before the engine takes the batch: a member the batch adds is not held yet, one it rewrites is.
    const asks = actsOfBatch(batch.mutations, priorHeldBy(engine));
    const result = await apply(batch, source);
    if (kept) sent.push({ asks, applied: result.ok });
    return result;
  });

  const tools = new Map(theWritingAndRunningTools(aHostThatAnswers()).map((tool) => [tool.name, tool]));
  const theTool = (name: string): McpToolDefinition => {
    const tool = tools.get(name);
    if (!tool) throw new Error(`the server defines no writing tool named ${name}`);
    return tool;
  };
  const seat = (acts: readonly WorkspaceAct[]): void => {
    installIdentitySnapshot({
      record: operator,
      wras: [],
      saidActsByWorkspaceId: new Map([[workspaceId, new Set(acts)]]),
    });
  };

  return {
    workspaceId,
    caller,
    sent,
    seat,
    aMember: (role) => anAgentOfAMember(`John Doe (${role})`, workspaceId, role),
    async aMock() {
      kept = false;
      const context = nextSwMutatorContextForWorkspace(workspaceId, { surfaceId: 'sw' });
      if (!context) throw new Error(`no sequencer for ${workspaceId}`);
      const mock = makeMock();
      await engine.apply(buildAddMockBatch(mock, context).batch, 'host');
      return mock.uid;
    },
    async make(name, args) {
      kept = false;
      seat(WORKSPACE_ACTS);
      return theTool(name).handler({ workspaceId, ...args }, caller);
    },
    async call(name, args, as = caller) {
      kept = true;
      const tool = theTool(name);
      const named = { workspaceId, ...args };
      await gateMcpToolCall(tool, named, EVERY_FAMILY_ON, as);
      return tool.handler(named, as);
    },
    shutDown() {
      spy.mockRestore();
      __resetRateLimiterForTests();
      disposeSyncService();
      clearIdentitySnapshot();
    },
  };
}
