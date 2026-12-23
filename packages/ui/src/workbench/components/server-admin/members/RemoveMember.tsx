/** A member's removal: the bin at the line's end (`RowActions`). It changes the page's draft, and Save writes it. */

import { DeleteOutlined } from '@ant-design/icons';
import type { WorkspaceMemberRow } from '@openheaders/core/capabilities';
import { Button } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import RowActions from '../RowActions';

const RemoveMember: React.FC<{
  member: WorkspaceMemberRow;
  disabled: boolean;
  onRemove: (member: WorkspaceMemberRow) => void;
}> = ({ member, disabled, onRemove }) => {
  const t = useT();
  return (
    <RowActions held={false}>
      <Button
        type="text"
        size="small"
        danger
        icon={<DeleteOutlined />}
        disabled={disabled}
        onClick={() => onRemove(member)}
        aria-label={t('workbench.workspace.members.removeAria')}
        data-testid={`workspace-members-remove-${member.userId}`}
      />
    </RowActions>
  );
};

export default RemoveMember;
