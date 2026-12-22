/** The question a switch of branch asks while work is uncommitted: commit it, stash it, or discard it. */

import { Button, Modal, Popconfirm } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type { BranchGestures } from '../../git/gestures/use-branches';

const SwitchDirtyModal: React.FC<{ branches: BranchGestures }> = ({ branches }) => {
  const t = useT();
  const { switchPrompt, setSwitchPrompt, switching, switchBranch } = branches;
  return (
    <Modal
      open={switchPrompt !== null}
      title={t('workbench.settings.gitPane.git.branch.dirtyTitle')}
      onCancel={() => setSwitchPrompt(null)}
      footer={null}
      data-testid="git-pane-switch-modal"
    >
      <p style={{ fontSize: 12.5, margin: '0 0 14px' }}>
        {switchPrompt !== null
          ? t('workbench.settings.gitPane.git.branch.dirtyBody', {
              count: switchPrompt.dirtyFiles,
              branch: switchPrompt.branch,
            })
          : ''}
      </p>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
        <Popconfirm
          title={t('workbench.settings.gitPane.git.branch.dirtyDiscardConfirm.title')}
          description={t('workbench.settings.gitPane.git.branch.dirtyDiscardConfirm.body')}
          okText={t('workbench.settings.gitPane.git.branch.dirtyDiscardConfirm.ok')}
          okButtonProps={{ danger: true }}
          onConfirm={() => {
            if (switchPrompt !== null) void switchBranch(switchPrompt.branch, 'discard');
          }}
        >
          <Button danger size="small" loading={switching} data-testid="git-pane-switch-discard">
            {t('workbench.settings.gitPane.git.branch.dirtyDiscard')}
          </Button>
        </Popconfirm>
        <Button
          size="small"
          loading={switching}
          onClick={() => {
            if (switchPrompt !== null) void switchBranch(switchPrompt.branch, 'stash');
          }}
          data-testid="git-pane-switch-stash"
        >
          {t('workbench.settings.gitPane.git.branch.dirtyStash')}
        </Button>
        <Button
          type="primary"
          size="small"
          loading={switching}
          onClick={() => {
            if (switchPrompt !== null) void switchBranch(switchPrompt.branch, 'commit');
          }}
          data-testid="git-pane-switch-commit"
        >
          {t('workbench.settings.gitPane.git.branch.dirtyCommit')}
        </Button>
      </div>
    </Modal>
  );
};

export default SwitchDirtyModal;
