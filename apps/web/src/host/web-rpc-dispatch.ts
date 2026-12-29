/**
 * Web host RPC dispatch — the in-process "reactor" the host bridge
 * calls into. The tab oracle lives in the same JS context as the
 * Workbench, so dispatch is a function call: universal host RPCs
 * first, the tab-answered request, gRPC, session, workflow and mock channels
 * (the tab is the context), the daemon-answered channels forwarded up the
 * single wire (admin plane, migration pull hydration), then the
 * host-neutral sync + awareness channels via {@link dispatchSyncRpc},
 * and a recognizable rejection for anything only other hosts
 * implement (chrome.tabs, DNR, CDP, …) so fire-and-forget callers
 * degrade quietly through the rpc-fallback filter.
 */

import { answerArrivalTrustRpc, dispatchSyncRpc, isArrivalTrustRpc } from '@openheaders/oracle/rpc';
import { peekActiveWorkspaceId } from '@openheaders/oracle/workspace/extension-workspace-store';
import { getStatusSnapshot } from '@openheaders/ui/shared/status';
import { getServedBackendSnapshot } from './served-backend-slot';
import { dispatchDiagnosticLogRpc, isDiagnosticLogChannel } from './tab-diagnostic-log';
import { dispatchTabMocksRpc, isTabMocksChannel } from './tab-mocks-rpc';
import { dispatchTabRequestsRpc, isTabRequestsChannel } from './tab-requests-rpc';
import { dispatchTabSessionsRpc, isTabSessionsChannel } from './tab-sessions-rpc';
import { dispatchTabWorkflowsRpc, isTabWorkflowsChannel } from './tab-workflows-rpc';
import { dispatchExportImportRpc, isExportImportChannel } from './web-export-import-rpc';
import { dispatchImportReportsRpc, isImportReportsChannel } from './web-import-reports-rpc';
import { fetchMigrationPullState, MIGRATION_GET_STATE_CHANNEL } from './wire-migration-mirror';
import { callWireRpc } from './wire-rpc';

export const RPC_NOT_IMPLEMENTED_PREFIX = "web host: RPC '";
export const RPC_NOT_IMPLEMENTED_SUFFIX = "' is not implemented";

export async function dispatchWebRpc(raw: unknown): Promise<unknown> {
  const message = (raw ?? {}) as Record<string, unknown>;
  const type = message.type;

  if (type === 'getActiveWorkspaceId') {
    return { activeWorkspaceId: peekActiveWorkspaceId() };
  }
  if (type === 'getStatusSnapshot') {
    return { snapshot: getStatusSnapshot() };
  }
  if (type === 'getBackendSyncStatusSnapshot') {
    return { snapshot: getServedBackendSnapshot() };
  }
  // The diagnostic log — this tab's own, kept in its memory: read and
  // cleared here.
  if (isDiagnosticLogChannel(type)) {
    return dispatchDiagnosticLogRpc(type);
  }
  // Daemon-admin channels are not the tab oracle's — they administer
  // the SERVING daemon, so they forward up the wire to its gated peer
  // admin plane and answer as the authenticated peer.
  if (typeof type === 'string' && type.startsWith('oh.daemon.')) {
    return callWireRpc(message);
  }
  // The HTTP send, the gRPC call and its riders, the Stop and the
  // cookie-jar trio — answered IN the tab (Phase W: the tab is the
  // context; the daemon only opens the socket through the delegating
  // transports).
  if (isTabRequestsChannel(type)) {
    return dispatchTabRequestsRpc(type, message);
  }
  // The three session Connects and their riders — answered IN the tab
  // the same way (the executor here over the delegating session
  // transports; the daemon opens the socket).
  if (isTabSessionsChannel(type)) {
    return dispatchTabSessionsRpc(type, message);
  }
  // A workflow's run, its cache read, its circuit reset and a step's
  // product — answered IN the tab too: the runner here over the same
  // delegating transports, the outcome in the tab's own live cache.
  if (isTabWorkflowsChannel(type)) {
    return dispatchTabWorkflowsRpc(type, message);
  }
  // A mock's ten calls — answered IN the tab too: it reads the mock and
  // resolves its values, and the serving daemon runs it.
  if (isTabMocksChannel(type)) {
    return dispatchTabMocksRpc(type, message);
  }
  // Migration pull hydration — the run lives on the serving daemon, so
  // the background-tasks tenant's mount-time getState forwards up the
  // wire to its operator-gated peer plane; every failure leg answers
  // the idle run state, never a rejection.
  if (type === MIGRATION_GET_STATE_CHANNEL) {
    return fetchMigrationPullState();
  }
  // Workspace export/import — the whole channel family answers from the
  // tab's own oracle over the same lifted modules the extension SW and
  // daemon spine share; imports emit local mutations that sync upstream.
  if (isExportImportChannel(type)) {
    return dispatchExportImportRpc(type, message);
  }
  // Import reports — kept in the tab's own storage, where the import was
  // made: written, found again by a pasted source, exported and cleared
  // here. Nothing of them goes up the wire.
  if (isImportReportsChannel(type)) {
    return dispatchImportReportsRpc(type, message);
  }
  // Trust at arrival — the person at this tab changes what it holds back
  // of a workspace, in the tab's own storage; nothing of it goes up the
  // wire.
  if (isArrivalTrustRpc(type)) {
    return answerArrivalTrustRpc(type, message);
  }

  const result = dispatchSyncRpc(message);
  if (result === null) {
    throw new Error(`${RPC_NOT_IMPLEMENTED_PREFIX}${String(type)}${RPC_NOT_IMPLEMENTED_SUFFIX}`);
  }
  if (result.kind === 'sync') return result.response;
  return await result.promise;
}
