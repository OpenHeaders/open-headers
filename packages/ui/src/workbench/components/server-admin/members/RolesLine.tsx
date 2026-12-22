/** The line under the Members list that leads to what each role may do: the next page of the group. */

import { Button, theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useOpenServerAdmin } from '../../../hooks/OpenServerAdminContext';

const RolesLine: React.FC = () => {
  const t = useT();
  const { token } = theme.useToken();
  const openAdministration = useOpenServerAdmin();
  if (openAdministration === null) return null;
  return (
    <div
      style={{ flex: 'none', marginTop: 8, padding: '0 2px', fontSize: 12, color: token.colorTextTertiary }}
      data-testid="workspace-members-roles"
    >
      {t('workbench.workspace.members.rolesLead')}{' '}
      <Button
        type="link"
        size="small"
        style={{ padding: 0, height: 'auto', fontSize: 12 }}
        onClick={() => openAdministration('roles')}
        data-testid="workspace-members-roles-link"
      >
        {t('workbench.settings.category.backendRoles.label')}
      </Button>
    </div>
  );
};

export default RolesLine;
