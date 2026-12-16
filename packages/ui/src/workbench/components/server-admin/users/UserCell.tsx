/**
 * Who a row is: their avatar (`PersonAvatar`), the name with "(you)"
 * after the reader's own, and under it the email the person signs in
 * with. What stands out about the record is in the Account column. A
 * user the page's draft changes carries the unsaved dot after the name.
 */

import { theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import ModifiedDot from '../../../../shared/settings-rows/ModifiedDot';
import PersonAvatar from '../PersonAvatar';
import type { DirectoryUser } from '../use-server-directory';
import { isDeactivated, isServiceAccount } from './user-facts';

const UserCell: React.FC<{ user: DirectoryUser; isSelf: boolean; unsaved: boolean }> = ({ user, isSelf, unsaved }) => {
  const t = useT();
  const { token } = theme.useToken();
  const service = isServiceAccount(user);
  const deactivated = isDeactivated(user);
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, opacity: deactivated ? 0.55 : 1 }}>
      <PersonAvatar
        userId={user.userId}
        name={user.displayName}
        size={32}
        service={service}
        deactivated={deactivated}
      />
      <div style={{ minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ fontWeight: 500, color: token.colorText, whiteSpace: 'nowrap' }}>{user.displayName}</span>
          {isSelf && (
            <span style={{ fontSize: 12, color: token.colorTextTertiary, whiteSpace: 'nowrap' }}>
              {t('workbench.serverAdmin.users.youMark')}
            </span>
          )}
          {unsaved && <ModifiedDot unsaved />}
        </div>
        <div style={{ fontSize: 12, color: token.colorTextSecondary, whiteSpace: 'nowrap' }}>
          {user.email ??
            t(service ? 'workbench.serverAdmin.users.signsInWithToken' : 'workbench.serverAdmin.users.noEmail')}
        </div>
      </div>
    </div>
  );
};

export default UserCell;
