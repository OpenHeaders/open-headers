/**
 * Who a row is: their avatar (`PersonAvatar`), the name, and on the
 * name's line what stands out about the record as outline pills — the
 * reader's own row first, as a dashed "You" — then under it the email
 * the person signs in with. A long name gives way to its pills. A user
 * the page's draft changes carries the unsaved dot at the line's end.
 */

import { theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import ModifiedDot from '../../../../shared/settings-rows/ModifiedDot';
import PersonAvatar from '../PersonAvatar';
import type { DirectoryUser } from '../use-server-directory';
import AccountTags from './AccountTags';
import { youPill } from './outline-pill';
import { isDeactivated, isServiceAccount } from './user-facts';

const ONE_LINE: React.CSSProperties = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };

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
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
          <span style={{ ...ONE_LINE, minWidth: 0, fontWeight: 500, color: token.colorText }}>{user.displayName}</span>
          {isSelf && <span style={youPill(token)}>{t('workbench.serverAdmin.users.youMark')}</span>}
          <AccountTags user={user} />
          {unsaved && <ModifiedDot unsaved />}
        </div>
        <div style={{ ...ONE_LINE, fontSize: 12, color: token.colorTextSecondary }}>
          {user.email ??
            t(service ? 'workbench.serverAdmin.users.signsInWithToken' : 'workbench.serverAdmin.users.noEmail')}
        </div>
      </div>
    </div>
  );
};

export default UserCell;
