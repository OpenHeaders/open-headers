/**
 * GitAlignedDiffViewer — one file's old and new text in the aligned
 * style: the workbench diff viewer under its own toolbar, both sides
 * padded so matching lines sit level.
 */

import {
  DEFAULT_DIFF_VIEWER_OPTIONS,
  type DiffViewerOptions,
  RichDiffEditor,
} from '@openheaders/ui/workbench/components/diff-viewer';
import type React from 'react';
import { useState } from 'react';

export interface GitAlignedDiffViewerProps {
  oldText: string;
  newText: string;
  language: string;
}

const GitAlignedDiffViewer: React.FC<GitAlignedDiffViewerProps> = ({ oldText, newText, language }) => {
  const [options, setOptions] = useState<DiffViewerOptions>(DEFAULT_DIFF_VIEWER_OPTIONS);
  return (
    <RichDiffEditor
      original={oldText}
      modified={newText}
      language={language}
      options={options}
      onOptionsChange={setOptions}
    />
  );
};

export default GitAlignedDiffViewer;
