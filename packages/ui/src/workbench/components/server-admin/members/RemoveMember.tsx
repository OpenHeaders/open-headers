/** A member's removal: the bin at the line's end, behind a confirm of its own (`RowActions`). */

import { DeleteOutlined } from '@ant-design/icons';
import type { WorkspaceMemberRow } from '@openheaders/core/capabilities';
import { Button, Popconfirm } from 'antd';
import { useState } from 'react';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { CONFIRM_LOOK } from '../OpenCard';
import RowActions from '../RowActions';

const RemoveMember: React.FC<{
  member: WorkspaceMemberRow;
  disabled: boolean;
  onRemove: (member: WorkspaceMemberRow) => void;
}> = ({ member, disabled, onRemove }) => {
  const t = useT();
  const [asking, setAsking] = useState(false);
  return (
    <RowActions held={asking}>
      <Popconfirm
        title={t('workbench.workspace.members.removeConfirm', { name: member.displayName })}
        okText={t('workbench.workspace.members.removeOk')}
        cancelText={t('shared.action.cancel')}
        okButtonProps={{ danger: true }}
        placement="topRight"
        onConfirm={() => onRemove(member)}
        onOpenChange={setAsking}
        styles={CONFIRM_LOOK}
      >
        <Button
          type="text"
          size="small"
          danger
          icon={<DeleteOutlined />}
          disabled={disabled}
          aria-label={t('workbench.workspace.members.removeAria')}
          data-testid={`workspace-members-remove-${member.userId}`}
        />
      </Popconfirm>
    </RowActions>
  );
};

export default RemoveMember;
