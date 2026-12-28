/**
 * Mock MCP tools — what an agent does with a workspace's mocks without
 * editing them (the mocks plan — the tools after the runner): list them
 * and what runs, start one, stop one, and read the calls one took.
 *
 * A Start is the engine's own: the mock is read from this host's copy
 * of its workspace, its values resolved here once, and handed to this
 * host's door through the one route every surface starts a mock by. It
 * names the person the call's token acts as, so a host that names its
 * people says whose word started the mock. It answers this computer
 * alone: opening a mock to the devices on the network is a person's
 * press. A host with no door runs no mocks and says so as a fact.
 *
 * The calls are the workspace's, never the host's: whoever reads the
 * workspace reads them masked — secrets as markers, no bodies — and each
 * read lands in the workspace's Activity Feed. A call as it came is
 * given only where the host's own switch for it is on, to a caller the
 * gate has asked the act of opening one; such a read is reported raw.
 */

import type { MockBindRefusalWire, MockCallRowWire, MockStartAnswer, RunningMockWire } from '@openheaders/core/bridge';
import { isFixedAnswer, isKnownRoute } from '@openheaders/core/mock';
import type { Mock } from '@openheaders/core/types';
import type { AwaitedMockRouteDoor } from '@openheaders/oracle/live/mock-route/host';
import { handleStartMock } from '@openheaders/oracle/live/mock-route/route';
import { snapshotMockPostStates } from '@openheaders/oracle/sync/service';
import type { MockDoor } from '../../mock';
import { type McpToolDefinition, McpToolInputError } from '../registry';
import { OPENS_A_CALL_UNMASKED, ofCallsThat, READS_THE_WORKSPACE, RUNS_A_MOCK } from '../tool-asks';
import {
  requireStringArg,
  requireWorkspace,
  resolveEnvironmentArg,
  resolveWorkspaceIdArg,
  WORKSPACE_ID_PROPERTY,
} from './common';
import { ENVIRONMENT_ID_PROPERTY } from './execute-tools';
import { LIST_LIMIT_DEFAULT, LIST_LIMIT_MAX, optionalNumber, optionalString, parsePage } from './traffic-tools';

export interface McpMockToolDeps {
  /** This host's door for mocks; `null` where it runs none. */
  readonly door: MockDoor | null;
  /** Set where the host is a server whose config states no address for mocks: it has no door, and says why. */
  readonly noAddressStated?: boolean;
  /** The host's switch for a call read as it came, read at each call. */
  readonly unmaskedCalls: () => boolean;
}

/** Cap on each body a call opened unmasked carries; a cut is always flagged. */
const BODY_CAP_CHARS = 100_000;

const MAX_PORT = 65_535;

const MOCK_UID_PROPERTY = {
  uid: { type: 'string', description: 'Mock uid from mocks_list.' },
} as const;

const STATUS_CLASSES = ['2xx', '3xx', '4xx', '5xx'] as const;
type StatusClass = (typeof STATUS_CLASSES)[number];

const MASKED_NOTE =
  'Read masked, a call shows its query and headers with values shaped like secrets (tokens, cookies, API keys, ' +
  'the caller key) as stable [redacted:<hash>] markers — equal markers mean equal values — and no body.';

/** A call opened with `unmasked: true` — the one call the gate asks the act of opening a call for. */
function asksItUnmasked(args: Record<string, unknown>): boolean {
  return args.unmasked === true;
}

function savedMocks(workspaceId: string): Mock[] {
  return snapshotMockPostStates(workspaceId).map((state) => state.mock);
}

function findMock(workspaceId: string, uid: string): Mock {
  const mock = savedMocks(workspaceId).find((saved) => saved.uid === uid);
  if (!mock) {
    throw new McpToolInputError(`no mock with uid '${uid}' in workspace '${workspaceId}' — see mocks_list`);
  }
  return mock;
}

function whyNoMocksRunHere(deps: McpMockToolDeps): string {
  return deps.noAddressStated === true
    ? "this server has no address for mocks, so it runs none — its administrator states one in the server's config"
    : 'this host runs no mocks';
}

/** Where a mock runs, as its door's row says it, with the calls it took since it started. */
function runningFacts(door: MockDoor, row: RunningMockWire): Record<string, unknown> {
  return {
    ...(row.address !== undefined ? { address: row.address } : {}),
    addresses: row.addresses,
    port: row.port,
    startedAt: row.startedAt,
    callsSinceStart: door.callCount(row.workspaceId, row.mockUid),
    ...(row.requiresKey === true ? { requiresCallerKey: true } : {}),
    ...(row.otherDevices === true ? { answersOtherDevices: true } : {}),
  };
}

/** The door as one person's Start reaches it: the mock answers this computer alone, and its values are that person's word. */
function doorOf(door: MockDoor, userId: string): AwaitedMockRouteDoor {
  return { ...door, start: (handed, port) => door.start(handed, port, false, userId) };
}

function bindRefusalWords(refusal: MockBindRefusalWire): string {
  switch (refusal.reason) {
    case 'port-in-use':
      return refusal.heldBy !== null
        ? `port ${refusal.port} is held by the mock '${refusal.heldBy.name}' — stop it, or pass port to start on another one this once`
        : `port ${refusal.port} is in use by another program — pass port to start on another one this once`;
    case 'port-not-allowed':
      return `the system does not give port ${refusal.port} — pass port to start on another one this once`;
    case 'bind-failed':
      return `port ${refusal.port} could not be opened${refusal.code !== null ? ` (${refusal.code})` : ''}`;
  }
}

/** Why a Start took nothing, as a fact and its sentence. */
function startRefusal(
  answer: Exclude<MockStartAnswer, { success: true }>,
  deps: McpMockToolDeps,
): Record<string, unknown> {
  switch (answer.reason) {
    case 'no-place':
      return { reason: answer.reason, message: whyNoMocksRunHere(deps) };
    case 'no-caller-key':
      return {
        reason: answer.reason,
        message: 'the mock asks its callers a key whose secret has no value on this host — every call would be refused',
      };
    case 'bind-refused':
      return { reason: answer.reason, message: bindRefusalWords(answer.refusal), refusal: answer.refusal };
    default:
      return { reason: answer.reason, message: 'the mock was not started' };
  }
}

function portArg(args: Record<string, unknown>): number | undefined {
  if (args.port === undefined) return undefined;
  const port = args.port;
  if (typeof port !== 'number' || !Number.isInteger(port) || port < 0 || port > MAX_PORT) {
    throw new McpToolInputError(`'port' must be a whole number from 0 to ${MAX_PORT} (0 lets the system pick)`);
  }
  return port;
}

function statusClassArg(args: Record<string, unknown>): StatusClass | undefined {
  const raw = optionalString(args, 'statusClass');
  if (raw === undefined) return undefined;
  const named = STATUS_CLASSES.find((known) => known === raw);
  if (named === undefined) throw new McpToolInputError("invalid statusClass — one of '2xx', '3xx', '4xx', '5xx'");
  return named;
}

interface CallFilters {
  method?: string;
  statusClass?: StatusClass;
  pathContains?: string;
}

function matchesCall(row: MockCallRowWire, filters: CallFilters): boolean {
  if (filters.method !== undefined && row.method.toUpperCase() !== filters.method) return false;
  if (filters.statusClass !== undefined && `${Math.floor(row.status / 100)}xx` !== filters.statusClass) return false;
  if (filters.pathContains !== undefined && !row.path.includes(filters.pathContains)) return false;
  return true;
}

/**
 * A call's row, with the route and the answer it landed on named as the
 * SAVED mock names them now — absent where the saved mock no longer
 * holds them, or the mock runs an older version of them.
 */
function projectCallRow(row: MockCallRowWire, saved: Mock | undefined): Record<string, unknown> {
  const route = saved?.routes.find((candidate) => candidate.uid === row.routeUid);
  const known = route !== undefined && isKnownRoute(route) ? route : undefined;
  const answer =
    known?.kind === 'answers' ? known.answers.find((candidate) => candidate.uid === row.answerUid) : undefined;
  return {
    seq: row.seq,
    at: row.at,
    method: row.method,
    path: row.path,
    status: row.status,
    routeUid: row.routeUid,
    answerUid: row.answerUid,
    ...(known !== undefined
      ? { route: known.kind === 'answers' ? `${known.method} ${known.path}` : `list ${known.path}` }
      : {}),
    ...(answer !== undefined && isFixedAnswer(answer) ? { answer: answer.name } : {}),
    ...(row.headerNames !== undefined ? { headerNames: row.headerNames } : {}),
  };
}

function capped(text: string): { content: string; truncated: boolean } {
  return text.length > BODY_CAP_CHARS
    ? { content: text.slice(0, BODY_CAP_CHARS), truncated: true }
    : { content: text, truncated: false };
}

function seqArg(args: Record<string, unknown>): number {
  const seq = args.seq;
  if (typeof seq !== 'number' || !Number.isInteger(seq) || seq < 1) {
    throw new McpToolInputError("'seq' is required and must be a call's number from mocks_calls");
  }
  return seq;
}

export function createMockToolDefinitions(deps: McpMockToolDeps): McpToolDefinition[] {
  const { door } = deps;

  /** The mock a call names: its saved name, or the running row's where the saved mock is gone. */
  function mockRef(workspaceId: string, uid: string): { uid: string; name?: string } {
    const name =
      savedMocks(workspaceId).find((saved) => saved.uid === uid)?.name ??
      door?.list(workspaceId).find((row) => row.mockUid === uid)?.name;
    return { uid, ...(name !== undefined ? { name } : {}) };
  }

  return [
    {
      name: 'mocks_list',
      title: 'List mocks',
      description:
        'List the mocks of a workspace — stand-in HTTP servers a person edits in the app — and which of them ' +
        'run on this host now. A row carries uid, name, the port it is saved with, its route count and whether ' +
        'it asks its callers a key; a running one also carries where it answers (address on a server, ' +
        'addresses and port on a computer), since when, and callsSinceStart — the calls it took since it ' +
        'started. A mock that runs here and is no longer saved is listed with saved: false, so it can still be ' +
        'stopped. runsMocksHere: false means this host starts none (whyNot says why). Mocks that run at another ' +
        'place — a teammate’s computer — are not on this list.',
      inputSchema: {
        type: 'object',
        properties: { ...WORKSPACE_ID_PROPERTY },
        additionalProperties: false,
      },
      tier: 'read',
      asks: READS_THE_WORKSPACE,
      resolveWorkspaceId: resolveWorkspaceIdArg,
      handler: async (args) => {
        const workspaceId = requireWorkspace(args);
        const running = door?.list(workspaceId) ?? [];
        const saved = savedMocks(workspaceId);
        const facts = (uid: string): Record<string, unknown> | null => {
          const row = running.find((candidate) => candidate.mockUid === uid);
          return door !== null && row !== undefined ? runningFacts(door, row) : null;
        };
        return {
          workspaceId,
          runsMocksHere: door !== null,
          ...(door === null ? { whyNot: whyNoMocksRunHere(deps) } : {}),
          mocks: [
            ...saved.map((mock) => ({
              uid: mock.uid,
              name: mock.name,
              saved: true,
              port: mock.port,
              routeCount: mock.routes.length,
              asksCallerKey: mock.callerKey !== undefined,
              running: facts(mock.uid),
            })),
            ...running
              .filter((row) => !saved.some((mock) => mock.uid === row.mockUid))
              .map((row) => ({ uid: row.mockUid, name: row.name, saved: false, running: facts(row.mockUid) })),
          ],
        };
      },
    },
    {
      name: 'mocks_start',
      title: 'Start mock',
      description:
        'Start a mock on this host, or start it again: its lists go back to their seed rows and its log is ' +
        'emptied. The mock is read from this host’s copy of the workspace and its {{variables}} are resolved ' +
        'here, once, under the environment named — the values are this host’s, as for requests_send. On a ' +
        'computer it answers at its saved port (pass port to use another one this once; 0 lets the system ' +
        'pick) and this computer only — answering other devices on the network is a person’s choice in the ' +
        'app. A server answers every mock at one address of its own and passes port by. Returns started: true ' +
        'with where it answers, or started: false with reason and a sentence — a port in use, a server with ' +
        'no address for mocks, a caller key with no value. Stop it with mocks_stop; read what it took with ' +
        'mocks_calls.',
      inputSchema: {
        type: 'object',
        properties: {
          ...MOCK_UID_PROPERTY,
          ...ENVIRONMENT_ID_PROPERTY,
          port: {
            type: 'number',
            description: `Port to answer on this once, 0 to ${MAX_PORT} (0 lets the system pick). Omit to use the mock's saved port.`,
          },
          ...WORKSPACE_ID_PROPERTY,
        },
        required: ['uid'],
        additionalProperties: false,
      },
      tier: 'execute',
      asks: RUNS_A_MOCK,
      resolveWorkspaceId: resolveWorkspaceIdArg,
      handler: async (args, caller) => {
        const workspaceId = requireWorkspace(args);
        const mock = findMock(workspaceId, requireStringArg(args, 'uid'));
        const port = portArg(args);
        const environmentId = resolveEnvironmentArg(workspaceId, args);
        const restarted = door?.list(workspaceId).some((row) => row.mockUid === mock.uid) ?? false;
        const answer = await handleStartMock(
          { workspaceId, mockUid: mock.uid, environmentId, ...(port !== undefined ? { port } : {}) },
          door === null ? null : doorOf(door, caller.userId),
        );
        const named = { workspaceId, mock: { uid: mock.uid, name: mock.name }, environmentId };
        if (!answer.success) return { ...named, started: false, ...startRefusal(answer, deps) };
        return {
          ...named,
          started: true,
          restarted,
          ...(answer.address !== undefined ? { address: answer.address } : {}),
          addresses: answer.addresses,
          port: answer.port,
        };
      },
    },
    {
      name: 'mocks_stop',
      title: 'Stop mock',
      description:
        'Stop a mock that runs on this host, whoever started it — a press in the app, a command, an agent. Its ' +
        'address stops answering at once; its log is kept until it starts again (mocks_calls still reads it). ' +
        'Returns stopped: true, or stopped: false with reason not-running when it does not run here. A mock ' +
        'that runs at another place is stopped from that place.',
      inputSchema: {
        type: 'object',
        properties: { ...MOCK_UID_PROPERTY, ...WORKSPACE_ID_PROPERTY },
        required: ['uid'],
        additionalProperties: false,
      },
      tier: 'execute',
      asks: RUNS_A_MOCK,
      resolveWorkspaceId: resolveWorkspaceIdArg,
      handler: async (args) => {
        const workspaceId = requireWorkspace(args);
        const uid = requireStringArg(args, 'uid');
        const named = { workspaceId, mock: mockRef(workspaceId, uid) };
        if (door === null) return { ...named, stopped: false, reason: 'no-place', message: whyNoMocksRunHere(deps) };
        const stopped = await door.stop(workspaceId, uid);
        return stopped
          ? { ...named, stopped: true }
          : { ...named, stopped: false, reason: 'not-running', message: 'the mock does not run on this host' };
      },
    },
    {
      name: 'mocks_calls',
      title: 'List the calls a mock took',
      description:
        'List the calls a mock took on this host since it last started, oldest first, as lean rows: seq (the ' +
        'call’s number), time, method, path, status, the route and the answer it landed on (routeUid null ' +
        'means no route matched and the mock answered 404), and the NAMES of the headers the call carried — ' +
        'never a header value, never a body (mocks_call_get opens one call). Filters run on the host: method, ' +
        'statusClass (2xx/3xx/4xx/5xx), pathContains, afterSeq (only calls after that number — pass the last ' +
        'seq you read to get what is new). callsSinceStart counts every call since the start; kept is how many ' +
        'the log still holds (the latest 500); matched is how many of those pass the filters. events are the ' +
        'log’s rows that are no call: started, updated, stopped. The log outlives a Stop and is emptied by the ' +
        'next Start.',
      inputSchema: {
        type: 'object',
        properties: {
          ...MOCK_UID_PROPERTY,
          method: { type: 'string', description: 'HTTP method filter (case-insensitive).' },
          statusClass: { type: 'string', enum: [...STATUS_CLASSES], description: 'Status bucket of the answer given.' },
          pathContains: { type: 'string', description: 'Substring match on the path as called.' },
          afterSeq: { type: 'number', description: 'Only calls numbered after this one.' },
          limit: { type: 'number', description: `Max rows (default ${LIST_LIMIT_DEFAULT}, max ${LIST_LIMIT_MAX}).` },
          offset: { type: 'number', description: 'Rows to skip (default 0) — pagination cursor.' },
          ...WORKSPACE_ID_PROPERTY,
        },
        required: ['uid'],
        additionalProperties: false,
      },
      tier: 'observe',
      asks: READS_THE_WORKSPACE,
      resolveWorkspaceId: resolveWorkspaceIdArg,
      handler: async (args) => {
        const workspaceId = requireWorkspace(args);
        const uid = requireStringArg(args, 'uid');
        const method = optionalString(args, 'method')?.toUpperCase();
        const statusClass = statusClassArg(args);
        const pathContains = optionalString(args, 'pathContains');
        const afterSeq = optionalNumber(args, 'afterSeq') ?? 0;
        const { limit, offset } = parsePage(args);
        const filters: CallFilters = {
          ...(method !== undefined ? { method } : {}),
          ...(statusClass !== undefined ? { statusClass } : {}),
          ...(pathContains !== undefined ? { pathContains } : {}),
        };

        const saved = savedMocks(workspaceId).find((mock) => mock.uid === uid);
        const log = door?.calls(workspaceId, uid, 0) ?? { startedAt: null, calls: [] };
        const matched = log.calls.filter((row) => row.seq > afterSeq && matchesCall(row, filters));
        const page = matched.slice(offset, offset + limit);
        return {
          workspaceId,
          mock: mockRef(workspaceId, uid),
          running: door?.list(workspaceId).some((row) => row.mockUid === uid) ?? false,
          startedAt: log.startedAt,
          callsSinceStart: door?.callCount(workspaceId, uid) ?? 0,
          kept: log.calls.length,
          matched: matched.length,
          offset,
          limit,
          hasMore: offset + page.length < matched.length,
          rows: page.map((row) => projectCallRow(row, saved)),
          events: log.events ?? [],
        };
      },
    },
    {
      name: 'mocks_call_get',
      title: 'Open one call a mock took',
      description:
        'Open one call a mock took by its number (seq from mocks_calls): the query, the headers the call came ' +
        'with and the headers of the answer. ' +
        MASKED_NOTE +
        ' Pass unmasked: true to read it as it came, bodies included (each capped at 100,000 characters, a cut ' +
        'flagged): that is given only where a person has turned on unmasked reads of mock calls for agents on ' +
        'this host, and only to a caller who may open a call whole in the workspace — otherwise the call is ' +
        'refused with the reason, and the masked read still works. The result says which it is in projection, ' +
        'and an unmasked read is marked in the Activity Feed.',
      inputSchema: {
        type: 'object',
        properties: {
          ...MOCK_UID_PROPERTY,
          seq: { type: 'number', description: 'The call’s number from mocks_calls.' },
          unmasked: {
            type: 'boolean',
            description: 'Read the call as it came, with its bodies. Default false — the masked read.',
          },
          ...WORKSPACE_ID_PROPERTY,
        },
        required: ['uid', 'seq'],
        additionalProperties: false,
      },
      tier: 'observe',
      asks: [...READS_THE_WORKSPACE, ...ofCallsThat(asksItUnmasked, OPENS_A_CALL_UNMASKED)],
      resolveWorkspaceId: resolveWorkspaceIdArg,
      handler: async (args, caller) => {
        const workspaceId = requireWorkspace(args);
        const uid = requireStringArg(args, 'uid');
        const seq = seqArg(args);
        const unmasked = asksItUnmasked(args);
        if (unmasked && !deps.unmaskedCalls()) {
          throw new McpToolInputError(
            'unmasked reads of mock calls are off on this host — a person turns on "Agents read mock calls ' +
              'unmasked" in Open Headers → Settings → MCP (on a server, its mcp.mockCallsUnmasked setting). Call ' +
              'again without unmasked for the masked read.',
          );
        }
        const detail = door?.callDetail(workspaceId, uid, seq, unmasked ? 'raw' : 'masked') ?? null;
        if (detail === null) {
          throw new McpToolInputError(
            `no call number ${seq} in the log of mock '${uid}' — the log keeps the latest calls since the mock ` +
              'last started; see mocks_calls',
          );
        }
        if (unmasked) caller.markRawRead?.();
        const saved = savedMocks(workspaceId).find((mock) => mock.uid === uid);
        const bodies =
          detail.bodies === null
            ? {
                bodiesUnavailable: unmasked
                  ? 'the log gave this call’s bodies up — bodies are kept under a size budget, the oldest going first'
                  : 'a masked read carries no bodies',
              }
            : {
                bodies: {
                  call: {
                    ...capped(detail.bodies.call),
                    ...(detail.bodies.callEncoding !== undefined ? { encoding: detail.bodies.callEncoding } : {}),
                  },
                  reply: capped(detail.bodies.reply),
                },
              };
        return {
          workspaceId,
          mock: mockRef(workspaceId, uid),
          projection: unmasked ? 'unmasked' : 'masked',
          call: projectCallRow(detail.row, saved),
          query: detail.query,
          callHeaders: detail.callHeaders,
          replyHeaders: detail.replyHeaders,
          ...bodies,
        };
      },
    },
  ];
}
