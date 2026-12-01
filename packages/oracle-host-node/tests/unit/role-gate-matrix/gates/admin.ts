/** The admin table's wire front — one gate for every channel, and the probe that answers without an audit row. */

import { ADMIN_STATUS_CHANNEL, type AdminChannelHandler } from '../../../../src/daemon/admin-channels';
import { createPeerAdminRpc } from '../../../../src/daemon/peer-admin-rpc';
import type { Gate } from '../gate';
import { verdictOf, verdictWhen } from '../verdict';

const A_CHANNEL = 'oh.daemon.users.list';

function plane() {
  const channels = new Map<string, AdminChannelHandler>([
    [A_CHANNEL, () => ({ users: [] })],
    [ADMIN_STATUS_CHANNEL, () => ({})],
  ]);
  return createPeerAdminRpc({ channels });
}

export const administerTheServer: Gate = async (rig) =>
  verdictOf(await rig.judged(() => plane().dispatch({ type: A_CHANNEL }, rig.peer)));

export const askWhetherIAdminister: Gate = async (rig) => {
  const answer = (await plane().dispatch({ type: ADMIN_STATUS_CHANNEL }, rig.peer)) as { admin: boolean };
  return verdictWhen(answer.admin);
};
