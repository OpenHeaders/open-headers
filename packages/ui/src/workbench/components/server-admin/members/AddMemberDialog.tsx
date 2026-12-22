/**
 * Add member: one of the server's people who is not a member yet, and
 * the role they get. The server tells an owner who can be added; someone
 * it does not know is added to the server first, by its administrator.
 */

import type { WorkspaceMemberCandidate } from '@openheaders/core/capabilities';
import { Button, Form, Modal, Select, theme } from 'antd';
import { useState } from 'react';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type { AssignableRole } from './member-facts';
import RoleChoice from './RoleChoice';

const AddMemberDialog: React.FC<{
  open: boolean;
  candidates: readonly WorkspaceMemberCandidate[];
  writing: boolean;
  /** Resolves true once the member is added: the dialog closes on it. */
  onAdd: (candidate: WorkspaceMemberCandidate, role: AssignableRole) => Promise<boolean>;
  onClose: () => void;
}> = ({ open, candidates, writing, onAdd, onClose }) => {
  const t = useT();
  const { token } = theme.useToken();
  const [userId, setUserId] = useState<string | null>(null);
  const [role, setRole] = useState<AssignableRole>('editor');
  const picked = candidates.find((candidate) => candidate.userId === userId);

  return (
    <Modal
      open={open}
      title={t('workbench.serverAdmin.members.addMember')}
      width={460}
      onCancel={onClose}
      afterClose={() => {
        setUserId(null);
        setRole('editor');
      }}
      footer={[
        <Button key="cancel" onClick={onClose}>
          {t('shared.action.cancel')}
        </Button>,
        <Button
          key="add"
          type="primary"
          disabled={picked === undefined}
          loading={writing}
          onClick={() => {
            if (picked === undefined) return;
            void onAdd(picked, role).then((added) => {
              if (added) onClose();
            });
          }}
          data-testid="workspace-members-add-confirm"
        >
          {t('workbench.serverAdmin.members.addMember')}
        </Button>,
      ]}
    >
      <Form layout="vertical" style={{ marginTop: 12 }}>
        <Form.Item
          label={t('workbench.serverAdmin.members.personLabel')}
          extra={candidates.length === 0 ? t('workbench.workspace.members.noneToAdd') : undefined}
        >
          <Select<string>
            showSearch
            placeholder={t('workbench.serverAdmin.members.personPlaceholder')}
            value={userId}
            onChange={setUserId}
            disabled={writing || candidates.length === 0}
            optionFilterProp="label"
            options={candidates.map((candidate) => ({
              value: candidate.userId,
              label: candidate.email ? `${candidate.displayName} — ${candidate.email}` : candidate.displayName,
            }))}
            data-testid="workspace-members-add-person"
          />
        </Form.Item>
        <Form.Item label={t('workbench.serverAdmin.members.columnRole')} style={{ marginBottom: 0 }}>
          <RoleChoice value={role} onChange={setRole} disabled={writing} testId="workspace-members-add-role" />
        </Form.Item>
      </Form>
      <div style={{ marginTop: 12, fontSize: 12, color: token.colorTextTertiary }}>
        {t('workbench.serverAdmin.members.notOnServer')}
      </div>
    </Modal>
  );
};

export default AddMemberDialog;
