/**
 * Workbench `executeGraphqlSubscription` route on the node host —
 * `execute-websocket-request-rpc.ts`'s sibling for the GraphqlRequest
 * entity kind's ONE operation that leaves the POST: the host-neutral
 * route in `@openheaders/oracle/live/session-route` (the entity
 * compiled into the WebSocket session it rides, the
 * `graphql-transport-ws` client mounted, the result a WebSocket
 * snapshot) over this host's seam (`session-route-host.ts`).
 */

import {
  type ExecuteWsSessionRouteResult,
  executeGraphqlSubscriptionRoute,
} from '@openheaders/oracle/live/session-route/ws-route';
import { createNodeSessionRouteHost, type NodeSessionDoor } from './session-route-host';

/** Handle one `executeGraphqlSubscription` bridge message, as the door it came through. */
export function handleExecuteGraphqlSubscriptionRpc(
  message: Record<string, unknown>,
  door: NodeSessionDoor,
): Promise<ExecuteWsSessionRouteResult> {
  return executeGraphqlSubscriptionRoute(message, createNodeSessionRouteHost(door));
}
