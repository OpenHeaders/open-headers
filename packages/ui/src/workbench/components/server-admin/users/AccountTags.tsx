/**
 * A row's Account column: what stands out about the record — an
 * administrator, a service account, a seat of their own, a deactivated
 * record — each as an outline pill, side by side from the column's
 * edge. A record with none leaves the column empty.
 */

import { theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type { DirectoryUser } from '../use-server-directory';
import { outlinePill } from './outline-pill';
import PersonalSeatTag from './PersonalSeatTag';
import { isDeactivated, isServiceAccount } from './user-facts';

const AccountTags: React.FC<{ user: DirectoryUser }> = ({ user }) => {
  const t = useT();
  const { token } = theme.useToken();
  const pill = outlinePill(token);
  return (
    <span style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
      {user.isDaemonAdmin && <span style={pill}>{t('workbench.serverAdmin.roles.daemonAdmin')}</span>}
      {isServiceAccount(user) && <span style={pill}>{t('workbench.serverAdmin.users.kindService')}</span>}
      {user.admission && <PersonalSeatTag admission={user.admission} />}
      {isDeactivated(user) && <span style={pill}>{t('workbench.serverAdmin.users.deactivatedTag')}</span>}
    </span>
  );
};

export default AccountTags;
