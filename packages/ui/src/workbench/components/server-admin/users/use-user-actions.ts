/**
 * The writes the Users page makes at once, each from a dialog or a
 * confirm of its own, on the `oh.daemon.users.*` bridge channels: the
 * call, the toast that answers it, the telemetry it owes, and the
 * directory read again after it. A user's roles are not here: they wait
 * in the page's draft until Save (`save-users-draft`).
 *
 * The desktop renderer reaches its own spine over IPC; the served web
 * tab forwards the same calls up its wire to the server's gated peer
 * admin plane, which judges every call as the caller.
 */

import { hostBridge } from '@openheaders/core/bridge';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { App as AntApp } from 'antd';
import { trackProductTelemetryEvent } from '../../../../shared/product-telemetry';
import type { DirectoryUser } from '../use-server-directory';
import type { DirectoryRole } from './directory-roles';
import { noteShareSent } from './save-users-draft';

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
  setPassword: (userId: string, password: string | null) => Promise<void>;
  setEmail: (userId: string, email: string | null) => Promise<void>;
  setGitEmail: (userId: string, gitEmail: string | null) => Promise<void>;
}

export function useUserActions(users: readonly DirectoryUser[] | null, refresh: () => Promise<void>): UserActions {
  const t = useT();
  const { message } = AntApp.useApp();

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
      noteShareSent(users ?? [], invite.workspaceId, invite.role);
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

  return {
    addUser,
    absorbSeat,
    deactivate,
    setPassword,
    setEmail,
    setGitEmail,
  };
}
