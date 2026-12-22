/**
 * What a page asks of the server that speaks for a workspace — the
 * `oh.workspaceMembers.*` and `oh.workspacePublicShare.*` channels the
 * workbench tab reaches through the bridged capabilities. The service
 * worker holds the wires to joined servers, so the call leaves here, to
 * the server the workspace's Org is bound to, and that server's answer
 * goes back as it is.
 */

import {
  askWorkspaceServer,
  WORKSPACE_SERVER_RPC_TYPES,
  type WorkspaceServerRpcType,
} from '@openheaders/oracle/sync/client/workspace-server-wire';
import type { HandlerMap, MessageHandler } from '../types';

function serverHandler(type: WorkspaceServerRpcType): MessageHandler {
  return ({ message, respond }) => {
    void askWorkspaceServer(type, message).then(respond);
    return true;
  };
}

export const workspaceServerHandlers: HandlerMap = Object.fromEntries(
  WORKSPACE_SERVER_RPC_TYPES.map((type) => [type, serverHandler(type)]),
);
