/**
 * A page session's scope as the halves a session executor takes
 * injected — one mapping for every page host (WebSocket, MQTT, gRPC, a
 * workflow run's session), so none hands an executor a resolution
 * without the hold it was built under (`page-session-hold.ts`): the
 * executor runs no hook and reads no token of a held session only when
 * it is told.
 *
 * The write half (`takeWorkspaceVariable`) is not here: a session an
 * editor connects adds it, a workflow run's session keeps no such layer.
 */

import type { MqttPageSessionScope } from '@openheaders/ui/workbench/components/mqtt-request-editor/mqtt-page-session';
import type { WsPageSessionScope } from '@openheaders/ui/workbench/components/websocket-request-editor/ws-page-session';

type PageSessionScope = Pick<
  WsPageSessionScope | MqttPageSessionScope,
  'resolve' | 'prepare' | 'referencesSecret' | 'totp' | 'held' | 'authChain' | 'scriptChain' | 'settingsChain'
>;

export function injectedSessionHalves(scope: PageSessionScope) {
  return {
    resolution: scope.resolve,
    prepareResolution: scope.prepare,
    referencesSecret: scope.referencesSecret,
    totp: scope.totp,
    ...(scope.held !== undefined ? { held: scope.held } : {}),
    authChain: scope.authChain,
    scriptChain: scope.scriptChain,
    settingsChain: scope.settingsChain,
  };
}
