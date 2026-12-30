/**
 * GitDiffBody — one file's pair as a diff's window and a diff's tab
 * both show it: a plain notice for a binary or an over-cap blob (under
 * the step through its files, where it is one of several), else
 * the viewer the Diff Viewer style setting names — connected
 * (`GitDiffViewer`) or aligned (`GitAlignedDiffViewer`). The surface
 * says how tall the viewer stands.
 */

import type { WorkspaceTreeFileDiffPairWire } from '@openheaders/core/bridge';
import type React from 'react';
import '@openheaders/ui/workbench/components/monaco/bootstrap';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useSettingValue } from '../../../../settings/hooks';
import GitAlignedDiffViewer from './GitAlignedDiffViewer';
import GitDiffFileStepper from './GitDiffFileStepper';
import type { GitDiffFileStep, GitDiffWindowChoice } from './GitDiffToolbar';
import GitDiffViewer, { type GitDiffSides } from './GitDiffViewer';
import type { GitDiffInclusion } from './use-git-diff-inclusion';

/** Monaco language for a tree path — the workspace tree is YAML-first. */
function diffLanguage(filePath: string): string {
  if (/\.ya?ml$/i.test(filePath)) return 'yaml';
  if (/\.json$/i.test(filePath)) return 'json';
  if (/\.md$/i.test(filePath)) return 'markdown';
  return 'plaintext';
}

export interface GitDiffBodyProps {
  diff: WorkspaceTreeFileDiffPairWire;
  /** How tall the viewer stands in its surface. */
  height: React.CSSProperties['height'];
  /** What the old and the new side are — a title over each pane of the connected viewer. */
  sides?: GitDiffSides;
  /** Absent where the diff's file is in no list: the connected viewer counts one file. */
  files?: GitDiffFileStep;
  /** What the next commit takes of the pair; absent where the pair is not one a commit takes in part. */
  inclusion?: GitDiffInclusion;
  /** Absent where the file has no source to jump to: Jump to Source is greyed. */
  onJumpToSource?: () => void;
  /** Absent where the diff has no other place to go: the gear's row is greyed. */
  windowChoice?: GitDiffWindowChoice;
}

const GitDiffBody: React.FC<GitDiffBodyProps> = ({
  diff,
  height,
  sides,
  files,
  inclusion,
  onJumpToSource,
  windowChoice,
}) => {
  const t = useT();
  const style = useSettingValue('diffViewer.style');
  // A file with no text to show is still one of its files: the step goes on past it.
  const stepper = files !== undefined && (
    <div style={{ display: 'flex', alignItems: 'center', gap: 2, marginBottom: 8 }} data-testid="git-diff-notice-files">
      <GitDiffFileStepper files={files} />
    </div>
  );
  if (diff.binary) {
    return (
      <>
        {stepper}
        <p style={{ fontSize: 12, margin: 0 }} data-testid="git-tool-diff-binary">
          {t('workbench.gitLog.diff.binary')}
        </p>
      </>
    );
  }
  if (diff.tooLarge) {
    return (
      <>
        {stepper}
        <p style={{ fontSize: 12, margin: 0 }} data-testid="git-tool-diff-too-large">
          {t('workbench.gitLog.diff.tooLarge', {
            size: String(Math.ceil(Math.max(diff.oldSize ?? 0, diff.newSize ?? 0) / 1024)),
          })}
        </p>
      </>
    );
  }
  return (
    <div style={{ height }} data-testid="git-tool-diff-editor">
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
          files={files}
          inclusion={inclusion}
          onJumpToSource={onJumpToSource}
          windowChoice={windowChoice}
        />
      )}
    </div>
  );
};

export default GitDiffBody;
