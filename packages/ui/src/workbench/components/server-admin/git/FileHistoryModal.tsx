/** One file's own history, opened from a commit that changed it. */

import { Modal } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type { FileHistory } from '../../git/gestures/use-history';
import CommitLine from './CommitLine';

const FileHistoryModal: React.FC<{ history: FileHistory | null; onClose: () => void }> = ({ history, onClose }) => {
  const t = useT();
  return (
    <Modal
      open={history !== null}
      title={history !== null ? t('workbench.settings.gitPane.git.history.fileTitle', { path: history.path }) : ''}
      onCancel={onClose}
      footer={null}
      data-testid="git-pane-file-history-modal"
    >
      {history !== null && history.entries.length === 0 && (
        <p style={{ fontSize: 12, margin: 0 }} data-testid="git-pane-file-history-empty">
          {t('workbench.settings.gitPane.git.history.fileEmpty')}
        </p>
      )}
      {history !== null && history.entries.length > 0 && (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0 }} data-testid="git-pane-file-history-list">
          {history.entries.map((entry) => (
            <CommitLine key={entry.sha} entry={entry} />
          ))}
        </ul>
      )}
    </Modal>
  );
};

export default FileHistoryModal;
