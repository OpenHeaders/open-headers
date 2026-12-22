/**
 * What a person holds on the organization itself, beside their
 * workspaces: the two functional roles, each a switch with what it
 * allows said under it, and — where the person was admitted on a seat of
 * their own — that seat, with the way to take it into the pool. A switch
 * moved is the page's draft, and waits for Save under the unsaved dot;
 * the seat is taken at once, behind its own confirm.
 *
 * Administrator is deliberately NOT workspace access: an administrator
 * still needs a grant to read a workspace (the front-door plan §4.4).
 */

import { Button, Popconfirm, Switch, theme } from 'antd';
import { useState } from 'react';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import ModifiedDot from '../../../../shared/settings-rows/ModifiedDot';
import type { DirectoryUser } from '../use-server-directory';
import OpenCard, { CONFIRM_LOOK } from '../OpenCard';
import { useUsersModel } from './UsersModel';
import { isDeactivated } from './user-facts';
import { draftedFlag } from './users-draft';

const CardLine: React.FC<{ name: string; says: string; unsaved?: boolean; children: React.ReactNode }> = ({
  name,
  says,
  unsaved,
  children,
}) => {
  const { token } = theme.useToken();
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '5px 0' }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: token.colorText }}>
          {name}
          {unsaved === true && <ModifiedDot unsaved />}
        </div>
        <div style={{ fontSize: 12, color: token.colorTextSecondary }}>{says}</div>
      </div>
      {children}
    </div>
  );
};

const OrganizationCard: React.FC<{ user: DirectoryUser }> = ({ user }) => {
  const t = useT();
  const { draft, saving, actions, wantFlag } = useUsersModel();
  const [busy, setBusy] = useState(false);
  const locked = busy || saving || isDeactivated(user);
  const admin = draftedFlag(draft, user, 'admin');
  const createWorkspaces = draftedFlag(draft, user, 'createWorkspaces');
  const seat = user.admission;
  const seatHealthy = seat !== undefined && (seat.status === 'licensed' || seat.status === 'grace');

  async function run(change: Promise<void>): Promise<void> {
    setBusy(true);
    try {
      await change;
    } finally {
      setBusy(false);
    }
  }

  return (
    <OpenCard title={t('workbench.serverAdmin.nav.organizationGroup')}>
      <CardLine
        name={t('workbench.serverAdmin.roles.daemonAdmin')}
        says={t('workbench.serverAdmin.roles.daemonAdminSays')}
        unsaved={admin.changed}
      >
        <Switch
          size="small"
          style={{ marginTop: 3 }}
          checked={admin.allowed}
          disabled={locked}
          onChange={(allowed) => wantFlag(user, 'admin', allowed)}
          aria-label={t('workbench.serverAdmin.roles.daemonAdmin')}
          data-testid={`server-admin-role-admin-${user.userId}`}
        />
      </CardLine>
      <CardLine
        name={t('workbench.serverAdmin.roles.createWorkspaces')}
        says={t('workbench.serverAdmin.roles.createWorkspacesSays')}
        unsaved={createWorkspaces.changed}
      >
        <Switch
          size="small"
          style={{ marginTop: 3 }}
          checked={createWorkspaces.allowed}
          disabled={locked}
          onChange={(allowed) => wantFlag(user, 'createWorkspaces', allowed)}
          aria-label={t('workbench.serverAdmin.roles.createWorkspaces')}
          data-testid={`server-admin-role-create-${user.userId}`}
        />
      </CardLine>
      {seat !== undefined && (
        <CardLine
          name={t('workbench.serverAdmin.seat.tag')}
          says={
            seatHealthy
              ? t('workbench.serverAdmin.seat.healthyTooltip', { id: seat.licenseId })
              : t('workbench.serverAdmin.seat.lapsedTooltip', { id: seat.licenseId, status: seat.status })
          }
        >
          <Popconfirm
            title={t('workbench.serverAdmin.seat.absorbTitle')}
            description={t('workbench.serverAdmin.seat.absorbDescription')}
            okText={t('workbench.serverAdmin.seat.absorbOk')}
            cancelText={t('workbench.serverAdmin.cancel')}
            styles={CONFIRM_LOOK}
            onConfirm={() => void run(actions.absorbSeat(user.userId))}
          >
            <Button size="small" disabled={locked} data-testid={`server-admin-seat-absorb-${user.userId}`}>
              {t('workbench.serverAdmin.seat.absorbCta')}
            </Button>
          </Popconfirm>
        </CardLine>
      )}
    </OpenCard>
  );
};

export default OrganizationCard;
