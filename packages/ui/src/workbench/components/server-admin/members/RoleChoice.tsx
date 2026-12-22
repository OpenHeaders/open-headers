/** The two roles an owner gives, each with the sentence of what it may do. */

import type { MessageKey } from '@openheaders/i18n';
import { Radio, theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { ROLE_LABELS } from '../users/directory-roles';
import { ASSIGNABLE_ROLES, type AssignableRole, isAssignableRole } from './member-facts';

const ROLE_SAYS: Record<AssignableRole, MessageKey> = {
  editor: 'workbench.serverAdmin.members.editorSays',
  viewer: 'workbench.serverAdmin.members.viewerSays',
};

const RoleChoice: React.FC<{
  value: AssignableRole;
  onChange: (role: AssignableRole) => void;
  disabled?: boolean;
  testId: string;
}> = ({ value, onChange, disabled, testId }) => {
  const t = useT();
  const { token } = theme.useToken();
  return (
    <Radio.Group
      value={value}
      disabled={disabled}
      onChange={(event) => {
        const next: unknown = event.target.value;
        if (typeof next === 'string' && isAssignableRole(next)) onChange(next);
      }}
      style={{ display: 'flex', flexDirection: 'column', gap: 6 }}
      data-testid={testId}
    >
      {ASSIGNABLE_ROLES.map((role) => (
        <Radio key={role} value={role} style={{ alignItems: 'flex-start' }} data-testid={`${testId}-${role}`}>
          <div style={{ color: token.colorText }}>{t(ROLE_LABELS[role])}</div>
          <div style={{ fontSize: 12, color: token.colorTextSecondary }}>{t(ROLE_SAYS[role])}</div>
        </Radio>
      ))}
    </Radio.Group>
  );
};

export default RoleChoice;
