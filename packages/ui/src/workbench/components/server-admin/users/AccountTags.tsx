/**
 * What stands out about a record — an administrator, a service account,
 * a seat of their own, a deactivated record — each as an outline pill,
 * on the name's line after the name. A record with none adds nothing.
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
    <>
      {user.isDaemonAdmin && <span style={pill}>{t('workbench.serverAdmin.roles.daemonAdmin')}</span>}
      {isServiceAccount(user) && <span style={pill}>{t('workbench.serverAdmin.users.kindService')}</span>}
      {user.admission && <PersonalSeatTag admission={user.admission} />}
      {isDeactivated(user) && <span style={pill}>{t('workbench.serverAdmin.users.deactivatedTag')}</span>}
    </>
  );
};

export default AccountTags;
