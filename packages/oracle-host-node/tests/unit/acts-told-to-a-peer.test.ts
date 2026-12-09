/**
 * The shared example, end to end (the Permissions plan, section 2): a
 * read-only member's host connects to a team's server and is told what
 * they may do; they are promoted and the host is told what differs; a
 * change that moves nobody's acts tells nothing.
 *
 * On the role gate matrix's rig — one server, one workspace, one person
 * — with a real bound socket server, the teller attached the way the
 * daemon spine attaches it, and a real client holding a token bound to
 * the person. The promotion is the grants' own writer, which is what
 * every way of changing a role ends on.
 *
 * Runs under Electron's Node ABI via this package's test script, like
 * the other real-server suites.
 */

import {
  actsFactOf,
  createDaemonUser,
  grantWorkspaceRole,
  type KeptActs,
  keptActsAfter,
  resolveDaemonPeerIdentitySnapshot,
  wholeActsMessage,
  workspaceActsHeld,
} from '@openheaders/core/identity';
import type { SyncActsMessage } from '@openheaders/core/protocol';
import { describe, expect, it } from 'vitest';
import { withRig } from './role-gate-matrix/rig';
import { until } from './said-acts-end-to-end/host-end';
import { grantThePersonARole, onATeamsServer } from './said-acts-end-to-end/team-server';

function heldOn(message: SyncActsMessage | KeptActs, workspaceId: string): readonly string[] | undefined {
  return workspaceId in message.workspaces ? message.lists[message.workspaces[workspaceId]] : undefined;
}

describe("a read-only member's host on a team's server", () => {
  it('is told what they may do right after the greeting, then what differs when they are promoted', async () => {
    await withRig('viewer', async (rig) => {
      await onATeamsServer(rig, true, async (connect) => {
        const host = await connect();
        expect(host.welcome.tellsActs).toBe(true);

        await until(() => host.acts.length === 1);
        const [whole] = host.acts;
        const asAViewer = workspaceActsHeld(await resolveDaemonPeerIdentitySnapshot(rig.userId), rig.workspaceId);
        expect(whole.whole).toBe(true);
        expect(whole.server).toEqual([]);
        expect(Object.keys(whole.workspaces)).toEqual([rig.workspaceId]);
        expect(heldOn(whole, rig.workspaceId)).toEqual(asAViewer);
        expect(asAViewer).toContain('workspace:read');
        expect(asAViewer).not.toContain('rule:update');

        // A change that moves nobody's acts: someone else is admitted and granted.
        const someoneElse = await createDaemonUser({ displayName: 'Jane Doe' });
        if (!someoneElse.ok) throw new Error('the directory refused Jane Doe');
        await grantWorkspaceRole({
          principalId: someoneElse.record.principal.id,
          workspaceId: rig.workspaceId,
          role: 'owner',
        });
        await host.roundTrip();
        expect(host.acts).toHaveLength(1);

        await grantThePersonARole(rig, 'editor');
        await until(() => host.acts.length === 2);
        const [, change] = host.acts;
        const promoted = await resolveDaemonPeerIdentitySnapshot(rig.userId);
        expect(change.whole).toBe(false);
        expect('server' in change).toBe(false);
        expect(Object.keys(change.workspaces)).toEqual([rig.workspaceId]);
        expect(heldOn(change, rig.workspaceId)).toEqual(workspaceActsHeld(promoted, rig.workspaceId));
        expect(heldOn(change, rig.workspaceId)).toContain('rule:update');

        // What the host keeps is what a host connecting now would be told.
        const kept = keptActsAfter(keptActsAfter(null, whole), change);
        const toldNow = keptActsAfter(null, wholeActsMessage(actsFactOf(promoted, [rig.workspaceId])));
        expect(kept?.server).toEqual(toldNow?.server);
        expect(kept?.known).toEqual(toldNow?.known);
        expect(kept && heldOn(kept, rig.workspaceId)).toEqual(toldNow && heldOn(toldNow, rig.workspaceId));
      });
    });
  });

  it('is told the whole again at each greeting', async () => {
    await withRig('viewer', async (rig) => {
      await onATeamsServer(rig, true, async (connect) => {
        const first = await connect();
        await until(() => first.acts.length === 1);
        first.close();

        const again = await connect();
        await until(() => again.acts.length === 1);

        expect(again.acts[0]).toEqual(first.acts[0]);
      });
    });
  });

  it('hears nothing of acts from a server that does not tell them', async () => {
    await withRig('viewer', async (rig) => {
      await onATeamsServer(rig, false, async (connect) => {
        const host = await connect();

        expect('tellsActs' in host.welcome).toBe(false);
        await host.roundTrip();
        expect(host.acts).toEqual([]);
      });
    });
  });
});
