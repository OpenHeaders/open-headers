/** The request plane — a send this host makes for a peer, the cookie jar, the script fact. */

import { createPeerRequestsRpc } from '../../../../src/daemon/peer-requests-rpc';
import type { Gate } from '../gate';
import { verdictOf } from '../verdict';

/** Past the gate nothing is sent: the verdict is the gate's alone. */
async function sendsNothing(): Promise<never> {
  throw new Error('the matrix sends no request');
}

function plane() {
  return createPeerRequestsRpc({
    executeRequest: sendsNothing,
    executeGraphqlRequest: sendsNothing,
    executeGrpcRequest: sendsNothing,
  });
}

function channel(type: string): Gate {
  return async (rig) =>
    verdictOf(await rig.judged(() => plane().dispatch({ type, workspaceId: rig.workspaceId }, rig.peer)));
}

export const runARequestHere = channel('executeRequest');
export const runAGraphqlRequestHere = channel('executeGraphqlRequest');
export const runAGrpcRequestHere = channel('executeGrpcRequest');
export const readTheCookieJar = channel('getCookieJarSummary');
export const readTheScriptFact = channel('getScriptRuntimeInfo');
export const clearTheCookieJar = channel('clearCookieJar');
export const deleteACookie = channel('deleteCookieJarEntry');
