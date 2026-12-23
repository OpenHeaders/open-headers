/**
 * Who a member is, as a user's line says who a user is (`UserCell`): the
 * avatar, the name, and on the name's line what stands out as outline
 * pills — the reader's own line first, as a dashed "You", where the
 * server marked it theirs — then under it the email the person signs in
 * with. A line the page's draft changes carries the unsaved dot at the
 * name line's end, and one it removes has its name struck through.
 */

import type { WorkspaceMemberRow } from '@openheaders/core/capabilities';
import { theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import ModifiedDot from '../../../../shared/settings-rows/ModifiedDot';
import PersonAvatar from '../PersonAvatar';
import { outlinePill, youPill } from '../users/outline-pill';
import { isServiceAccount } from './member-facts';
import type { DraftedMemberState } from './members-draft';

const ONE_LINE: React.CSSProperties = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };

const MemberCell: React.FC<{ member: WorkspaceMemberRow; state: DraftedMemberState }> = ({ member, state }) => {
  const t = useT();
  const { token } = theme.useToken();
  const pill = outlinePill(token);
  const service = isServiceAccount(member);
  const removed = state === 'removed';
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }} data-draft={state}>
      <PersonAvatar userId={member.userId} name={member.displayName} size={32} service={service} />
      <div style={{ minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
          <span
            style={{
              ...ONE_LINE,
              minWidth: 0,
              fontWeight: 500,
              color: removed ? token.colorTextTertiary : token.colorText,
              textDecoration: removed ? 'line-through' : undefined,
            }}
          >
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
          {state !== 'kept' && <ModifiedDot unsaved />}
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
