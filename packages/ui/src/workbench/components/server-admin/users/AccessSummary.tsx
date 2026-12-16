/**
 * A row's workspace access at a glance: the first two workspaces with
 * their roles, and how many more there are — as the page's draft leaves
 * them, so the glance says what a Save would make true. The whole list,
 * and every change to it, is in the open row's access card.
 */

import { Tag, theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type { DirectoryUser } from '../use-server-directory';
import WorkspaceLabel from '../WorkspaceLabel';
import { isDirectoryRole, ROLE_LABELS } from './directory-roles';
import { useUsersModel } from './UsersModel';
import { draftedGrants } from './users-draft';

const SHOWN_AT_A_GLANCE = 2;

const AccessSummary: React.FC<{ user: DirectoryUser }> = ({ user }) => {
  const t = useT();
  const { token } = theme.useToken();
  const { draft, workspaceOf } = useUsersModel();
  const grants = draftedGrants(draft, user).filter((grant) => grant.state !== 'removed');
  if (grants.length === 0) {
    return <span style={{ color: token.colorTextTertiary }}>{t('workbench.serverAdmin.grants.none')}</span>;
  }
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
      {grants.slice(0, SHOWN_AT_A_GLANCE).map((grant) => (
        <Tag key={grant.workspaceId} variant="filled" style={{ marginInlineEnd: 0 }}>
          {/* A role a newer server says is shown as it said it — never a refusal. */}
          <WorkspaceLabel workspace={workspaceOf(grant.workspaceId)} size={14}>
            {` · ${isDirectoryRole(grant.role) ? t(ROLE_LABELS[grant.role]) : grant.role}`}
          </WorkspaceLabel>
        </Tag>
      ))}
      {grants.length > SHOWN_AT_A_GLANCE && (
        <span style={{ fontSize: 12, color: token.colorTextSecondary }}>
          +{grants.length - SHOWN_AT_A_GLANCE}
        </span>
      )}
    </span>
  );
};

export default AccessSummary;
