/**
 * DiffModal — a diff's separate window: one file's change as an old/new
 * pair (`GitDiffBody`) under a title that names the file as the
 * workbench names it (`NamedFileTitle`). The diff data arrives fetched;
 * the surface that opened it says what each side is, where the file has
 * a source how to jump to it, and — where the diff could show in an
 * editor tab instead — what the pair is of, so the viewer's gear can
 * move it there.
 */

import type { WorkspaceTreeFileDiffPairWire } from '@openheaders/core/bridge';
import { Modal } from 'antd';
import type React from 'react';
import type { GitDiffSource } from '../../../types';
import GitDiffBody from './diff/GitDiffBody';
import type { GitDiffFileStep } from './diff/GitDiffToolbar';
import type { GitDiffSides } from './diff/GitDiffViewer';
import { gitDiffHasTabs, moveGitDiffToTab } from './diff/git-diff-place';
import { useGitDiffInclusion } from './diff/use-git-diff-inclusion';
import { useGitDiffRevert } from './diff/use-git-diff-revert';
import NamedFileTitle from './NamedFileTitle';

export interface DiffModalProps {
  diff: WorkspaceTreeFileDiffPairWire | null;
  /** What the old and the new side are — a title over each pane of the connected viewer. */
  sides?: GitDiffSides;
  /** What the pair is of. Absent where this window is the diff's only place (over another window). */
  source?: GitDiffSource;
  /** Where the file stands among the files it was shown with; absent, the diff is over one file. */
  files?: GitDiffFileStep;
  /** Opens the editor of what the file is and closes this window; absent, Jump to Source is greyed. */
  onJumpToSource?: (path: string) => void;
  /** Reads the pair again once this window has written the file; absent, the window gives no change up. */
  onReread?: () => void;
  onClose: () => void;
}

const NO_REREAD = (): void => {};

const DiffModal: React.FC<DiffModalProps> = ({
  diff,
  sides,
  source,
  files,
  onJumpToSource,
  onReread,
  onClose,
}) => {
  const inclusion = useGitDiffInclusion(source, diff);
  const revert = useGitDiffRevert(onReread === undefined ? null : source, diff, onReread ?? NO_REREAD);
  return (
    <Modal
      open={diff !== null}
      title={diff !== null ? <NamedFileTitle messageKey="workbench.gitLog.diff.title" path={diff.path} /> : ''}
      onCancel={onClose}
      footer={null}
      width="82%"
      destroyOnHidden
      data-testid="git-tool-diff-modal"
    >
      {diff !== null && (
        <GitDiffBody
          diff={diff}
          height="62vh"
          sides={sides}
          files={files}
          inclusion={inclusion}
          revert={revert}
          onJumpToSource={
            onJumpToSource === undefined
              ? undefined
              : () => {
                  // The editor opens in a tab under this window: the window gives way to it.
                  onJumpToSource(diff.path);
                  onClose();
                }
          }
          windowChoice={
            source === undefined || !gitDiffHasTabs()
              ? undefined
              : {
                  separate: true,
                  onToggle: () => {
                    moveGitDiffToTab(source);
                    onClose();
                  },
                }
          }
        />
      )}
    </Modal>
  );
};

export default DiffModal;
