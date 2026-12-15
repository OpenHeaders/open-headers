/**
 * Sending a draft: each change is one call on the `oh.daemon.users.*`
 * bridge channels, sent one after another — the server takes a change a
 * call. A change the server refuses, or a call that never lands, does
 * not stop the ones after it: what landed is done, and what did not is
 * told back so it can stay in the draft.
 */

import { hostBridge } from '@openheaders/core/bridge';
import { bucketScale } from '@openheaders/core/telemetry';
import { trackProductTelemetryEvent } from '../../../../shared/product-telemetry';
import type { DirectoryUser } from '../use-server-directory';
import type { DirectoryRole } from './directory-roles';
import type { DraftChange } from './users-draft';

export interface DraftSaveOutcome {
  readonly sent: number;
  /** What the first change that did not land said, or `null` when every one landed. */
  readonly firstFailure: string | null;
}

/**
 * A grant that landed on a workspace the user was not on is a share sent
 * (the telemetry v2 plan §4): the admin route, the role it opened, the
 * workspace's size as a bucket — the people already granted on it, the
 * new one, and the operator. A changed role on a workspace the user is
 * already on is no new share.
 */
export function noteShareSent(users: readonly DirectoryUser[], workspaceId: string, role: DirectoryRole): void {
  const granted = users.filter((user) => user.grants.some((grant) => grant.workspaceId === workspaceId));
  trackProductTelemetryEvent({
    name: 'share_sent',
    route: 'server-admin',
    role,
    members: bucketScale(granted.length + 2),
  });
}

/** One change, sent; `null` when it landed, what was said when it did not. */
async function sendChange(change: DraftChange, lastAdminSentence: string): Promise<string | null> {
  try {
    if (change.kind === 'revoke') {
      const resp = await hostBridge.call('oh.daemon.users.revokeGrant', {
        userId: change.userId,
        workspaceId: change.workspaceId,
      });
      return resp.ok ? null : resp.error;
    }
    if (change.kind === 'grant') {
      // The server's grant replaces the role where the user is already on the workspace.
      const resp = await hostBridge.call('oh.daemon.users.grant', {
        userId: change.userId,
        workspaceId: change.workspaceId,
        role: change.role,
      });
      return resp.ok ? null : resp.error;
    }
    if (change.kind === 'admin') {
      const resp = await hostBridge.call('oh.daemon.users.setDaemonAdmin', {
        userId: change.userId,
        allowed: change.allowed,
      });
      if (resp.ok) return null;
      // Branch on the typed reason, never the message — the lockout
      // refusal deserves its own sentence.
      return resp.reason === 'last-daemon-admin' ? lastAdminSentence : resp.error;
    }
    const resp = await hostBridge.call('oh.daemon.users.setCreateWorkspaces', {
      userId: change.userId,
      allowed: change.allowed,
    });
    return resp.ok ? null : resp.error;
  } catch (err) {
    return (err as Error).message;
  }
}

export async function saveUsersDraft(
  changes: readonly DraftChange[],
  users: readonly DirectoryUser[],
  lastAdminSentence: string,
): Promise<DraftSaveOutcome> {
  let firstFailure: string | null = null;
  for (const change of changes) {
    const failure = await sendChange(change, lastAdminSentence);
    if (failure !== null) {
      firstFailure ??= failure;
      continue;
    }
    if (change.kind === 'grant' && change.added) noteShareSent(users, change.workspaceId, change.role);
  }
  return { sent: changes.length, firstFailure };
}
