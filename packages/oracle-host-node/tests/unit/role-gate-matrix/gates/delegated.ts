/**
 * The delegated planes — a request or a socket a peer already resolved
 * and hands this host. The frames name their workspace and nothing else,
 * so past the gate each is refused for its shape and opens nothing.
 */

import {
  DELEGATE_GRPC_INVOKE_CHANNEL,
  DELEGATE_GRPC_OPEN_CHANNEL,
  DELEGATE_MQTT_OPEN_CHANNEL,
  DELEGATE_REQUEST_CHANNEL,
  DELEGATE_WS_OPEN_CHANNEL,
} from '@openheaders/core/protocol';
import { createDelegatedRequestsRpc } from '../../../../src/daemon/delegated-requests-rpc';
import { createDelegatedSocketsRpc } from '../../../../src/daemon/delegated-sockets-rpc';
import type { WsPeerRpcHooks } from '../../../../src/host-runtime/ws-server';
import type { Gate } from '../gate';
import { verdictOf } from '../verdict';

function channel(plane: () => WsPeerRpcHooks, type: string): Gate {
  return async (rig) =>
    verdictOf(await rig.judged(() => plane().dispatch({ type, workspaceId: rig.workspaceId }, rig.peer)));
}

export const handOverAResolvedRequest = channel(createDelegatedRequestsRpc, DELEGATE_REQUEST_CHANNEL);
export const handOverAGrpcCall = channel(createDelegatedRequestsRpc, DELEGATE_GRPC_INVOKE_CHANNEL);
export const openAWebSocketHere = channel(createDelegatedSocketsRpc, DELEGATE_WS_OPEN_CHANNEL);
export const openAnMqttSessionHere = channel(createDelegatedSocketsRpc, DELEGATE_MQTT_OPEN_CHANNEL);
export const openAGrpcStreamHere = channel(createDelegatedSocketsRpc, DELEGATE_GRPC_OPEN_CHANNEL);
