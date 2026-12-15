/**
 * Every write the Users page makes, on the `oh.daemon.users.*` bridge
 * channels: the call, the toast that answers it, the telemetry it owes,
 * and the directory read again after it. The page's pieces say when; this
 * is the one place that says how.
 *
 * The desktop renderer reaches its own spine over IPC; the served web
 * tab forwards the same calls up its wire to the server's gated peer
 * admin plane, which judges every call as the caller.
 */

import { hostBridge } from '@openheaders/core/bridge';
import { bucketScale } from '@openheaders/core/telemetry';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { App as AntApp } from 'antd';
import { trackProductTelemetryEvent } from '../../../../shared/product-telemetry';
import type { DirectoryUser } from '../use-server-directory';
import type { DirectoryRole } from './directory-roles';

export interface UserInvite {
  kind: 'user' | 'service';
  displayName: string;
  email?: string;
  password?: string;
  personalLicense?: string;
  workspaceId: string;
  role: DirectoryRole;
}

/** How an admission ended: the two walls are told apart from any other refusal, each has its own way on. */
export type AddUserOutcome = 'added' | 'seat-limit-reached' | 'service-limit-reached' | 'failed';

export interface UserActions {
  addUser: (invite: UserInvite) => Promise<AddUserOutcome>;
  absorbSeat: (userId: string) => Promise<void>;
  deactivate: (userId: string) => Promise<void>;
  grant: (userId: string, workspaceId: string, role: DirectoryRole) => Promise<void>;
  revokeGrant: (userId: string, workspaceId: string) => Promise<void>;
  setPassword: (userId: string, password: string | null) => Promise<void>;
  setEmail: (userId: string, email: string | null) => Promise<void>;
  setGitEmail: (userId: string, gitEmail: string | null) => Promise<void>;
  setDaemonAdmin: (userId: string, allowed: boolean) => Promise<void>;
  setCreateWorkspaces: (userId: string, allowed: boolean) => Promise<void>;
}

export function useUserActions(users: readonly DirectoryUser[] | null, refresh: () => Promise<void>): UserActions {
  const t = useT();
  const { message } = AntApp.useApp();

  // A grant that landed is a share sent (the telemetry v2 plan §4): the
  // admin route, the role it opened, the workspace's size as a bucket —
  // the people already granted on it, the new one, and the operator.
  function noteShareSent(workspaceId: string, role: DirectoryRole): void {
    const granted = (users ?? []).filter((user) => user.grants.some((grant) => grant.workspaceId === workspaceId));
    trackProductTelemetryEvent({
      name: 'share_sent',
      route: 'server-admin',
      role,
      members: bucketScale(granted.length + 2),
    });
  }

  async function addUser(invite: UserInvite): Promise<AddUserOutcome> {
    try {
      const service = invite.kind === 'service';
      const resp = await hostBridge.call('oh.daemon.users.create', {
        displayName: invite.displayName.trim(),
        // A service account is email-less (no-login) and holds no seat:
        // whatever a switch of kind left behind in the form is dropped here.
        email: service ? undefined : invite.email?.trim() || undefined,
        password: invite.password || undefined,
        personalLicense: service ? undefined : invite.personalLicense?.trim() || undefined,
        ...(service ? { kind: 'service' } : {}),
        // Admission confers access (the server-access plan A2): the
        // grant lands in the same act as the admission.
        grants: [{ workspaceId: invite.workspaceId, role: invite.role }],
      });
      if (!resp.ok) {
        if (resp.reason === 'seat-limit-reached') trackProductTelemetryEvent({ name: 'limit_hit', limit: 'seats' });
        if (resp.reason === 'service-limit-reached') {
          trackProductTelemetryEvent({ name: 'limit_hit', limit: 'service-accounts' });
        }
        message.error(t('workbench.serverAdmin.users.addFailed', { message: resp.error }));
        return resp.reason === 'seat-limit-reached' || resp.reason === 'service-limit-reached' ? resp.reason : 'failed';
      }
      noteShareSent(invite.workspaceId, invite.role);
      await refresh();
      return 'added';
    } catch (err) {
      message.error(t('workbench.serverAdmin.users.addFailed', { message: (err as Error).message }));
      return 'failed';
    }
  }

  async function absorbSeat(userId: string): Promise<void> {
    try {
      const resp = await hostBridge.call('oh.daemon.users.absorbSeat', { userId });
      if (!resp.ok) throw new Error(resp.error);
      message.success(t('workbench.serverAdmin.seat.absorbed'));
      await refresh();
    } catch (err) {
      message.error(t('workbench.serverAdmin.seat.absorbFailed', { message: (err as Error).message }));
    }
  }

  async function deactivate(userId: string): Promise<void> {
    try {
      const resp = await hostBridge.call('oh.daemon.users.deactivate', { userId });
      if (!resp.ok) throw new Error(resp.error);
      message.success(t('workbench.serverAdmin.deactivate.done'));
      await refresh();
    } catch (err) {
      message.error(t('workbench.serverAdmin.deactivate.failed', { message: (err as Error).message }));
    }
  }

  async function grant(userId: string, workspaceId: string, role: DirectoryRole): Promise<void> {
    try {
      const resp = await hostBridge.call('oh.daemon.users.grant', { userId, workspaceId, role });
      if (!resp.ok) throw new Error(resp.error);
      noteShareSent(workspaceId, role);
      await refresh();
    } catch (err) {
      message.error(t('workbench.serverAdmin.grants.grantFailed', { message: (err as Error).message }));
    }
  }

  async function revokeGrant(userId: string, workspaceId: string): Promise<void> {
    try {
      const resp = await hostBridge.call('oh.daemon.users.revokeGrant', { userId, workspaceId });
      if (!resp.ok) throw new Error(resp.error);
      await refresh();
    } catch (err) {
      message.error(t('workbench.serverAdmin.grants.revokeFailed', { message: (err as Error).message }));
    }
  }

  async function setPassword(userId: string, password: string | null): Promise<void> {
    try {
      const resp = await hostBridge.call('oh.daemon.users.setPassword', { userId, password });
      if (!resp.ok) throw new Error(resp.error);
      message.success(
        password === null
          ? t('workbench.serverAdmin.password.removedDone')
          : t('workbench.serverAdmin.password.setDone'),
      );
      await refresh();
    } catch (err) {
      message.error(t('workbench.serverAdmin.password.updateFailed', { message: (err as Error).message }));
    }
  }

  async function setEmail(userId: string, email: string | null): Promise<void> {
    if (email === null) return;
    try {
      const resp = await hostBridge.call('oh.daemon.users.setEmail', { userId, email });
      if (!resp.ok) throw new Error(resp.error);
      message.success(t('workbench.serverAdmin.email.setDone'));
      await refresh();
    } catch (err) {
      message.error(t('workbench.serverAdmin.email.updateFailed', { message: (err as Error).message }));
    }
  }

  async function setGitEmail(userId: string, gitEmail: string | null): Promise<void> {
    try {
      const resp = await hostBridge.call('oh.daemon.users.setGitEmail', { userId, gitEmail });
      if (!resp.ok) throw new Error(resp.error);
      message.success(
        gitEmail === null
          ? t('workbench.serverAdmin.gitEmail.removedDone')
          : t('workbench.serverAdmin.gitEmail.setDone'),
      );
      await refresh();
    } catch (err) {
      message.error(t('workbench.serverAdmin.gitEmail.updateFailed', { message: (err as Error).message }));
    }
  }

  async function setDaemonAdmin(userId: string, allowed: boolean): Promise<void> {
    try {
      const resp = await hostBridge.call('oh.daemon.users.setDaemonAdmin', { userId, allowed });
      if (!resp.ok) {
        // Branch on the typed reason, never the message — the lockout
        // refusal deserves its own sentence.
        throw new Error(resp.reason === 'last-daemon-admin' ? t('workbench.serverAdmin.roles.lastAdmin') : resp.error);
      }
      message.success(
        allowed
          ? t('workbench.serverAdmin.roles.daemonAdminGranted')
          : t('workbench.serverAdmin.roles.daemonAdminRevoked'),
      );
      await refresh();
    } catch (err) {
      message.error(t('workbench.serverAdmin.roles.updateFailed', { message: (err as Error).message }));
    }
  }

  async function setCreateWorkspaces(userId: string, allowed: boolean): Promise<void> {
    try {
      const resp = await hostBridge.call('oh.daemon.users.setCreateWorkspaces', { userId, allowed });
      if (!resp.ok) throw new Error(resp.error);
      message.success(
        allowed
          ? t('workbench.serverAdmin.roles.createWorkspacesGranted')
          : t('workbench.serverAdmin.roles.createWorkspacesRevoked'),
      );
      await refresh();
    } catch (err) {
      message.error(t('workbench.serverAdmin.roles.updateFailed', { message: (err as Error).message }));
    }
  }

  return {
    addUser,
    absorbSeat,
    deactivate,
    grant,
    revokeGrant,
    setPassword,
    setEmail,
    setGitEmail,
    setDaemonAdmin,
    setCreateWorkspaces,
  };
}
