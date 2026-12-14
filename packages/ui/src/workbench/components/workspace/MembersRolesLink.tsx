/**
 * MembersRolesLink — the Members dialog's last line: the way to Settings ›
 * Roles and permissions, where what each role may do is read. Drawn where
 * a shell hands the Settings opener and the page is there. A press closes
 * the dialog first, so Settings is never opened over it.
 *
 * The page speaks of the workspace the workbench shows, whichever row's
 * dialog the press came from: the roles are the same in every workspace.
 */

import { Button, theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useOpenSettings } from '../../hooks/OpenSettingsContext';
import { useCategoryShown } from '../../settings/use-category-shown';

const ROLES_CATEGORY_ID = 'backendRoles';

const MembersRolesLink: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const t = useT();
  const { token } = theme.useToken();
  const openSettings = useOpenSettings();
  const pageShown = useCategoryShown(ROLES_CATEGORY_ID);
  if (openSettings === null || !pageShown) return null;
  return (
    <div data-testid="workspace-members-roles" style={{ marginTop: 12, fontSize: 12, color: token.colorTextSecondary }}>
      {t('workbench.workspace.members.rolesLead')}{' '}
      <Button
        type="link"
        size="small"
        style={{ padding: 0, height: 'auto', fontSize: 12 }}
        data-testid="workspace-members-roles-link"
        onClick={() => {
          onClose();
          openSettings({ categoryId: ROLES_CATEGORY_ID });
        }}
      >
        {t('workbench.settings.category.backendRoles.label')}
      </Button>
    </div>
  );
};

export default MembersRolesLink;
