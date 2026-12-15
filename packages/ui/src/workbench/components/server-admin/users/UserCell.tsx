/**
 * Who a row is: initials in a circle (a service account's own mark
 * instead), the name with what stands out about the record as quiet
 * tags, and under it the email the person signs in with. A user the
 * page's draft changes carries the unsaved dot after the name.
 */

import { ApiOutlined } from '@ant-design/icons';
import { Avatar, Tag, theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import ModifiedDot from '../../../../shared/settings-rows/ModifiedDot';
import type { DirectoryUser } from '../use-server-directory';
import PersonalSeatTag from './PersonalSeatTag';
import { initialsOf, isDeactivated, isServiceAccount } from './user-facts';

const QUIET_TAG = { marginInlineEnd: 0 };

const UserCell: React.FC<{ user: DirectoryUser; isSelf: boolean; unsaved: boolean }> = ({ user, isSelf, unsaved }) => {
  const t = useT();
  const { token } = theme.useToken();
  const service = isServiceAccount(user);
  const deactivated = isDeactivated(user);
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, opacity: deactivated ? 0.55 : 1 }}>
      <Avatar
        size={32}
        icon={service ? <ApiOutlined /> : undefined}
        style={{
          flex: 'none',
          background: token.colorFillSecondary,
          color: token.colorTextSecondary,
          fontSize: 12,
          fontWeight: 600,
        }}
      >
        {initialsOf(user.displayName)}
      </Avatar>
      <div style={{ minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ fontWeight: 500, color: token.colorText, whiteSpace: 'nowrap' }}>{user.displayName}</span>
          {unsaved && <ModifiedDot unsaved />}
          {isSelf && (
            <Tag variant="filled" style={QUIET_TAG}>
              {t('workbench.settings.rolesPane.you')}
            </Tag>
          )}
          {user.isDaemonAdmin && (
            <Tag variant="filled" color="gold" style={QUIET_TAG}>
              {t('workbench.serverAdmin.roles.daemonAdmin')}
            </Tag>
          )}
          {service && (
            <Tag variant="filled" color="geekblue" style={QUIET_TAG}>
              {t('workbench.serverAdmin.users.kindService')}
            </Tag>
          )}
          {user.admission && <PersonalSeatTag admission={user.admission} />}
          {deactivated && (
            <Tag variant="filled" style={QUIET_TAG}>
              {t('workbench.serverAdmin.users.deactivatedTag')}
            </Tag>
          )}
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
