import { dispatchSyncRpc } from '@openheaders/oracle/rpc';
import type { Rig } from '../rig';

/** A frame through the engine's dispatcher, as the socket hands it over for this person's peer. */
export async function dispatchAsPeer(rig: Rig, message: Record<string, unknown>): Promise<unknown> {
  const routed = dispatchSyncRpc(message, { userId: rig.userId, deviceId: rig.peer.deviceId });
  if (routed === null) throw new Error(`the engine's dispatcher does not own ${String(message.type)}`);
  return routed.kind === 'async' ? routed.promise : routed.response;
}
