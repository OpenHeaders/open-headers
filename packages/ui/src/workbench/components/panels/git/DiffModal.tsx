/**
 * DiffModal — one file's change as an old/new pair, with plain notices
 * for binary and over-cap blobs. The pair shows in the viewer the Diff
 * Viewer style setting names: connected (`GitDiffViewer`) or aligned
 * (`GitAlignedDiffViewer`). The diff data arrives fetched; the surface
 * that opened it says what each side is and, where the file has a
 * source, how to jump to it. The title names the file as the workbench
 * names it (`NamedFileTitle`).
 */

import type { WorkspaceTreeFileDiffPairWire } from '@openheaders/core/bridge';
import { Modal } from 'antd';
import type React from 'react';
import '@openheaders/ui/workbench/components/monaco/bootstrap';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useSettingValue } from '../../../settings/hooks';
import GitAlignedDiffViewer from './diff/GitAlignedDiffViewer';
import GitDiffViewer, { type GitDiffSides } from './diff/GitDiffViewer';
import NamedFileTitle from './NamedFileTitle';

/** Monaco language for a tree path — the workspace tree is YAML-first. */
function diffLanguage(filePath: string): string {
  if (/\.ya?ml$/i.test(filePath)) return 'yaml';
  if (/\.json$/i.test(filePath)) return 'json';
  if (/\.md$/i.test(filePath)) return 'markdown';
  return 'plaintext';
}

export interface DiffModalProps {
  diff: WorkspaceTreeFileDiffPairWire | null;
  /** What the old and the new side are — a title over each pane of the connected viewer. */
  sides?: GitDiffSides;
  /** Opens the editor of what the file is and closes this window; absent, Jump to Source is greyed. */
  onJumpToSource?: (path: string) => void;
  onClose: () => void;
}

const DiffModal: React.FC<DiffModalProps> = ({ diff, sides, onJumpToSource, onClose }) => {
  const t = useT();
  const style = useSettingValue('diffViewer.style');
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
      {diff !== null && diff.binary && (
        <p style={{ fontSize: 12, margin: 0 }} data-testid="git-tool-diff-binary">
          {t('workbench.gitLog.diff.binary')}
        </p>
      )}
      {diff !== null && !diff.binary && diff.tooLarge && (
        <p style={{ fontSize: 12, margin: 0 }} data-testid="git-tool-diff-too-large">
          {t('workbench.gitLog.diff.tooLarge', {
            size: String(Math.ceil(Math.max(diff.oldSize ?? 0, diff.newSize ?? 0) / 1024)),
          })}
        </p>
      )}
      {diff !== null && !diff.binary && !diff.tooLarge && (
        <div style={{ height: '62vh' }} data-testid="git-tool-diff-editor">
          {style === 'aligned' ? (
            <GitAlignedDiffViewer
              oldText={diff.oldContent ?? ''}
              newText={diff.newContent ?? ''}
              language={diffLanguage(diff.path)}
            />
          ) : (
            <GitDiffViewer
              path={diff.path}
              oldText={diff.oldContent ?? ''}
              newText={diff.newContent ?? ''}
              language={diffLanguage(diff.path)}
              sides={sides}
              onJumpToSource={
                onJumpToSource === undefined
                  ? undefined
                  : () => {
                      // The editor opens in a tab under this window: the window gives way to it.
                      onJumpToSource(diff.path);
                      onClose();
                    }
              }
            />
          )}
        </div>
      )}
    </Modal>
  );
};

export default DiffModal;
