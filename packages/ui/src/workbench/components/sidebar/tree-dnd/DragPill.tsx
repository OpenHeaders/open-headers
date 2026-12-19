/**
 * DragPill — what travels with the pointer while rows are dragged: the
 * dock's `.rules-drag-preview`, compact, carrying one row's icon and
 * label or "N items".
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import type React from 'react';

/** What the pill shows of the one row it carries. */
export interface PillFace {
  icon: React.ReactNode;
  label: string;
}

interface DragPillProps<Row> {
  moving: readonly Row[];
  /** The face of a moving row — asked for the one row a pill of one carries. */
  pillOf: (row: Row) => PillFace | null;
}

export function DragPill<Row>({ moving, pillOf }: DragPillProps<Row>): React.ReactElement {
  const t = useT();
  const first = moving.length === 1 ? pillOf(moving[0]) : null;
  if (first !== null) {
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
