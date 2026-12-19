/**
 * DropPlaceholderRow — the empty dashed row at the spot the drop would
 * land in, inset to the landing depth, with the landing parent's guide.
 */

import type React from 'react';
import { ROW_HEIGHT, rowPaddingLeft } from '../tree-geometry';
import { DropGuideLine } from './DropGuideLine';
import type { DropFeedback } from './tree-dnd-feedback';

interface DropPlaceholderRowProps {
  feedback: DropFeedback;
  placeholderStyle: React.CSSProperties;
}

export function DropPlaceholderRow({ feedback, placeholderStyle }: DropPlaceholderRowProps): React.ReactElement {
  return (
    <div className="tree-dnd-row" style={{ height: ROW_HEIGHT }}>
      {feedback.guide ? <DropGuideLine left={feedback.guide.left} /> : null}
      <div
        className="rules-sidebar-item tree-dnd-placeholder"
        style={{ marginLeft: rowPaddingLeft(feedback.placeholder.depth), ...placeholderStyle }}
        aria-hidden
      />
    </div>
  );
}
