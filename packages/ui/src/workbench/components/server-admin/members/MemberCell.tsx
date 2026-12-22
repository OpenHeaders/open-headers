/**
 * Who a member is, as a user's line says who a user is (`UserCell`): the
 * avatar, the name, and on the name's line what stands out as outline
 * pills — the reader's own line first, as a dashed "You", where the
 * server marked it theirs — then under it the email the person signs in
 * with.
 */

import type { WorkspaceMemberRow } from '@openheaders/core/capabilities';
import { theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import PersonAvatar from '../PersonAvatar';
import { outlinePill, youPill } from '../users/outline-pill';
import { isServiceAccount } from './member-facts';

const ONE_LINE: React.CSSProperties = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };

const MemberCell: React.FC<{ member: WorkspaceMemberRow }> = ({ member }) => {
  const t = useT();
  const { token } = theme.useToken();
  const pill = outlinePill(token);
  const service = isServiceAccount(member);
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
      <PersonAvatar userId={member.userId} name={member.displayName} size={32} service={service} />
      <div style={{ minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
          <span style={{ ...ONE_LINE, minWidth: 0, fontWeight: 500, color: token.colorText }}>
            {member.displayName}
          </span>
          {member.self === true && <span style={youPill(token)}>{t('workbench.serverAdmin.users.youMark')}</span>}
          {service && <span style={pill}>{t('workbench.serverAdmin.users.kindService')}</span>}
          {member.operator === true && <span style={pill}>{t('workbench.workspace.members.operatorTag')}</span>}
          {member.origin !== undefined && (
            <span style={pill} title={t('workbench.workspace.members.managedTooltip')}>
              {t('workbench.workspace.members.managedTag')}
            </span>
          )}
        </div>
        <div style={{ ...ONE_LINE, fontSize: 12, color: token.colorTextSecondary }}>
          {member.email ??
            t(service ? 'workbench.serverAdmin.users.signsInWithToken' : 'workbench.serverAdmin.users.noEmail')}
        </div>
      </div>
    </div>
  );
};

export default MemberCell;
