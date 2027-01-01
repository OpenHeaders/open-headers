/**
 * MCP server install — engine-opaque wiring only. Builds the tool
 * registry (read + observe + write + execute + secrets tiers; tier gating
 * is per call in the engine), injects the Node host's execution
 * capabilities (Node transport + chain runner) and the agent-traffic
 * tap, reads the MCP settings from `OH.settingsUser`
 * (same dotted-key record the daemon bind supervisor reads), and hands
 * back the HTTP handler the daemon bind composes onto its socket.
 *
 * Settings, all default-off / read-only-by-default:
 *
 *   - `mcp.enabled`      — master switch. Off ⇒ the `/mcp` path 404s.
 *   - `mcp.allowObserve` — enables `observe`-tier tools (agent traffic).
 *   - `mcp.allowWrite`   — enables `write`-tier tools (Phase 2).
 *   - `mcp.allowExecute` — enables `execute`-tier tools (Phase 3); a
 *     call of one from another device asks the peer planes' remote
 *     switch as well (`peer-execute-opt-in.ts`).
 *   - `mcp.allowSecrets` — enables `secrets`-tier tools (Phase 5).
 *   - `mcp.mockCallsUnmasked` — a call a mock took may be read as it
 *     came, by a caller the gate has asked the act of opening one.
 *
 * The handler reads the mirrored settings per request, so a toggle
 * flip applies immediately — no rebind, no app restart.
 */

import type { IncomingMessage } from 'node:http';
import { hostStorage, OH } from '@openheaders/core/storage';
import { createNodeRequestTransport } from '../live/node-request-transport';
import {
  createDiffToolDefinitions,
  createExecuteToolDefinitions,
  createImportToolDefinitions,
  createMcpHttpHandler,
  createMcpToolRegistry,
  createMockToolDefinitions,
  createReadToolDefinitions,
  createRunToolDefinitions,
  createRuntimeToolDefinitions,
  createSecretToolDefinitions,
  createSessionToolDefinitions,
  createTrafficToolDefinitions,
  createWorkflowControlToolDefinitions,
  createWriteToolDefinitions,
  type McpHttpHandler,
  type McpMockToolDeps,
  type McpObserveCallEvent,
  type McpPolicy,
  type McpToolTier,
} from '../mcp';
import type { TrafficSessionQuery, TrafficTap } from '../traffic';
import { runRegisteredWorkflowRefresh } from './live/chain-runner';
import { runRequestSuite } from './live/suite-runner';
import { defaultPeerExecuteOptIn, type PeerExecuteOptIn } from './peer-execute-opt-in';

export interface McpServerInstall {
  readonly handler: McpHttpHandler;
  /** The master switch as the handler reads it for the next request. */
  isEnabled(): boolean;
  dispose(): void;
}

interface McpSettings {
  enabled: boolean;
  policy: McpPolicy;
  /** A call a mock took may be read as it came — the calls tool's own grant, apart from every family. */
  mockCallsUnmasked: boolean;
}

function policyFromSettings(
  values: Record<string, unknown> | undefined,
  peerExecute: Pick<PeerExecuteOptIn, 'remoteIn'>,
): McpSettings {
  const enabled = values?.['mcp.enabled'] === true;
  const tiers = new Set<McpToolTier>(['read']);
  if (values?.['mcp.allowObserve'] === true) tiers.add('observe');
  if (values?.['mcp.allowWrite'] === true) tiers.add('write');
  if (values?.['mcp.allowExecute'] === true) tiers.add('execute');
  if (values?.['mcp.allowSecrets'] === true) tiers.add('secrets');
  return {
    enabled,
    policy: { enabledTiers: tiers, sendsForOtherDevices: peerExecute.remoteIn(values ?? {}) },
    mockCallsUnmasked: values?.['mcp.mockCallsUnmasked'] === true,
  };
}

export interface InstallMcpServerOptions {
  /** Reported in the MCP `initialize` result — the host app's version. */
  serverVersion: string;
  /** Trusted-proxy-aware resolver of the address a call came from — see `McpHttpHandlerOptions`. */
  resolvePeer?: (req: IncomingMessage) => string;
  /**
   * The egress opt-in the peer planes hold: its remote tier is what the
   * Execute family asks of a call from another device. Absent (test
   * rigs) the desktop's remote-off default.
   */
  peerExecute?: Pick<PeerExecuteOptIn, 'remoteIn'>;
  /** Observe-visibility sink (the agent-traffic plan §4) — the spine
   *  lands each successful `observe`-tier call in the Activity Feed. */
  onObserveCall?: (event: McpObserveCallEvent) => void;
  /** The agent-traffic tap (PLAN §5) — injected by the boot spine; the
   *  observe-tier `traffic_*` tools register only when present. */
  trafficTap?: TrafficTap;
  /** The sessions-archive read plane (PLAN §11.5, C7) — the observe-tier
   *  session tools register only when present. Redaction and the raw
   *  grant live below it; tools are pure projection consumers. */
  trafficSessions?: TrafficSessionQuery;
  /**
   * This host's door for mocks — `null` where it runs none — and whether
   * that is a server with no address stated for them. The mock tools
   * start and stop at it, and read the calls its mocks took. Absent, a
   * host that runs none.
   */
  mocks?: Pick<McpMockToolDeps, 'door' | 'noAddressStated'>;
  /** This build authors a workflow's session steps — see `WriteToolOptions`. */
  workflowSessionAuthoring?: boolean;
  /** This device keeps trust at arrival — see `WriteToolOptions`. */
  keepsArrivalTrust?: boolean;
}

export async function installMcpServer(options: InstallMcpServerOptions): Promise<McpServerInstall> {
  const peerExecute = options.peerExecute ?? defaultPeerExecuteOptIn();
  let current = policyFromSettings((await hostStorage.get(OH.settingsUser)) ?? {}, peerExecute);

  const unsubscribe = hostStorage.subscribe(OH.settingsUser, (next) => {
    current = policyFromSettings(next, peerExecute);
  });

  const handler = createMcpHttpHandler({
    registry: createMcpToolRegistry([
      ...createReadToolDefinitions(),
      ...(options.trafficTap !== undefined
        ? createTrafficToolDefinitions({
            tap: options.trafficTap,
            // traffic_to_rule's dual-switch guard: write-tier by gate,
            // but it reads observed traffic — live-read like the policy.
            isObserveEnabled: () => current.policy.enabledTiers.has('observe'),
          })
        : []),
      ...(options.trafficSessions !== undefined
        ? createSessionToolDefinitions({ sessions: options.trafficSessions })
        : []),
      ...createDiffToolDefinitions(),
      ...createWriteToolDefinitions({
        workflowSessionAuthoring: options.workflowSessionAuthoring,
        keepsArrivalTrust: options.keepsArrivalTrust,
      }),
      ...createWorkflowControlToolDefinitions(),
      // The unmasked grant is read live, like the policy: a flip applies to the next call.
      ...createMockToolDefinitions({
        door: options.mocks?.door ?? null,
        noAddressStated: options.mocks?.noAddressStated,
        unmaskedCalls: () => current.mockCallsUnmasked,
      }),
      ...createImportToolDefinitions({ keepsArrivalTrust: options.keepsArrivalTrust }),
      ...createRuntimeToolDefinitions(),
      ...createSecretToolDefinitions(),
      ...createExecuteToolDefinitions({
        transport: createNodeRequestTransport(),
        runWorkflow: runRegisteredWorkflowRefresh,
      }),
      ...createRunToolDefinitions({
        runSuite: runRequestSuite,
        runWorkflow: runRegisteredWorkflowRefresh,
      }),
    ]),
    isEnabled: () => current.enabled,
    getPolicy: () => current.policy,
    serverVersion: options.serverVersion,
    resolvePeer: options.resolvePeer,
    ...(options.onObserveCall !== undefined ? { onObserveCall: options.onObserveCall } : {}),
  });

  return {
    handler,
    isEnabled: () => current.enabled,
    dispose() {
      unsubscribe();
    },
  };
}
