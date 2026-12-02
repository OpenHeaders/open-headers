/**
 * What a team's server sent one person's host — the proof's first half.
 *
 * The server runs for real on the rig and is shut down before the
 * member's own host boots: a server and a client host stand on the same
 * process-wide seams (host storage, the workspace store, the identity
 * mirror), so one process holds one of them at a time and the frames the
 * server sent are what joins the two halves.
 */

import { type SyncActsMessage, SyncWelcomeMessageSchema } from '@openheaders/core/protocol';
import type { Org } from '@openheaders/core/types';
import * as v from 'valibot';
import { withRig } from '../role-gate-matrix/rig';
import { type HostEnd, until } from './host-end';
import { grantThePersonARole, onATeamsServer } from './team-server';

export interface ToldByATeamsServer {
  /** The Org the server greeted as. */
  readonly org: Org;
  /** The team's workspace the person is a member of. */
  readonly workspaceId: string;
  /** Whether its greeting said it tells acts. */
  readonly tellsActs: boolean;
  /** Its acts messages in the order they came: the whole after the greeting, then what differed at each change. */
  readonly acts: readonly SyncActsMessage[];
}

function recorded(host: HostEnd, workspaceId: string): ToldByATeamsServer {
  const welcome = v.parse(SyncWelcomeMessageSchema, host.welcome);
  if (!welcome.accepted || welcome.org === undefined) throw new Error('the greeting named no Org');
  return { org: welcome.org, workspaceId, tellsActs: welcome.tellsActs === true, acts: [...host.acts] };
}

/** A read-only member's host connects and is told; they are promoted to editor and it is told what differs. */
export function toldToAReadOnlyMemberThenPromoted(): Promise<ToldByATeamsServer> {
  return withRig('viewer', (rig) =>
    onATeamsServer(rig, true, async (connect) => {
      const host = await connect();
      await until(() => host.acts.length === 1);
      await grantThePersonARole(rig, 'editor');
      await until(() => host.acts.length === 2);
      return recorded(host, rig.workspaceId);
    }),
  );
}

/** The same member's host connects to a server that does not tell acts. */
export function greetedByAServerThatTellsNoActs(): Promise<ToldByATeamsServer> {
  return withRig('viewer', (rig) =>
    onATeamsServer(rig, false, async (connect) => {
      const host = await connect();
      await host.roundTrip();
      return recorded(host, rig.workspaceId);
    }),
  );
}
