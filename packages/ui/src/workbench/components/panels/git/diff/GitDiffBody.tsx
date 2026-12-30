/**
 * GitDiffBody — one file's pair as a diff's window and a diff's tab
 * both show it: a binary or an over-cap blob under the header every
 * diff has, each pane saying why it draws nothing (`GitDiffNoText`),
 * else the viewer the Diff Viewer style setting names — connected
 * (`GitDiffViewer`) or aligned (`GitAlignedDiffViewer`). The surface
 * says how tall the body stands.
 */

import type { WorkspaceTreeFileDiffPairWire } from '@openheaders/core/bridge';
import type React from 'react';
import '@openheaders/ui/workbench/components/monaco/bootstrap';
import { useSettingValue } from '../../../../settings/hooks';
import GitAlignedDiffViewer from './GitAlignedDiffViewer';
import GitDiffNoText from './GitDiffNoText';
import type { GitDiffFileStep, GitDiffWindowChoice } from './GitDiffToolbar';
import GitDiffViewer, { type GitDiffSides } from './GitDiffViewer';
import type { GitDiffInclusion } from './use-git-diff-inclusion';
import type { GitDiffRevert } from './use-git-diff-revert';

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
  /** Gives one change of the pair up in the working file; absent where the new side is no file to write. */
  revert?: GitDiffRevert;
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
  revert,
  onJumpToSource,
  windowChoice,
}) => {
  const style = useSettingValue('diffViewer.style');
  if (diff.binary || diff.tooLarge) {
    return (
      <div style={{ height }}>
        <GitDiffNoText
          diff={diff}
          sides={sides}
          files={files}
          onJumpToSource={onJumpToSource}
          windowChoice={windowChoice}
        />
      </div>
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
          revert={revert}
          onJumpToSource={onJumpToSource}
          windowChoice={windowChoice}
        />
      )}
    </div>
  );
};

export default GitDiffBody;
