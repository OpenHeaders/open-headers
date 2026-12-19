/**
 * DragPill — what travels with the pointer while rows are dragged: the
 * dock's `.rules-drag-preview`, compact, carrying one row's icon and
 * label or "N items".
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import type React from 'react';
import type { TreeNode } from '../types';

export function DragPill({ moving }: { moving: readonly TreeNode[] }): React.ReactElement {
  const t = useT();
  const [first] = moving;
  if (moving.length === 1 && first) {
    return (
      <div className="rules-drag-preview tree-dnd-pill">
        <span className="rules-drag-preview-icon">{first.icon}</span>
        <span className="rules-drag-preview-label">{first.label}</span>
      </div>
    );
  }
  return (
    <div className="rules-drag-preview tree-dnd-pill">
      <span className="rules-drag-preview-label">
        {t('workbench.sidebar.dnd.itemsCount', { count: moving.length })}
      </span>
    </div>
  );
}
