/**
 * EmptySection — what a section with no row shows: that it is empty, and
 * the roads to its first content, each drawn only where it is handed.
 */

import { PlusOutlined } from '@ant-design/icons';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { theme } from 'antd';
import type React from 'react';

/** A second link under an empty section's Create — the section's own starting content. */
export interface EmptySectionAction {
  label: string;
  onClick: () => void;
  testId: string;
}

interface EmptySectionProps {
  create?: () => void;
  extra?: EmptySectionAction;
}

export function EmptySection({ create, extra }: EmptySectionProps): React.ReactElement {
  const { token } = theme.useToken();
  const t = useT();
  return (
    <div className="rules-sidebar-empty-state">
      <span style={{ color: token.colorTextSecondary, fontSize: 12, fontWeight: 600 }}>
        {t('workbench.sidebar.emptySection')}
      </span>
      {create && (
        <button type="button" className="rules-sidebar-create-btn" style={{ color: token.colorText }} onClick={create}>
          <PlusOutlined style={{ fontSize: 10 }} /> {t('workbench.sidebar.emptySectionCreate')}
        </button>
      )}
      {extra && (
        <button
          type="button"
          className="rules-sidebar-create-btn"
          style={{ color: token.colorText }}
          onClick={extra.onClick}
          data-testid={extra.testId}
        >
          <PlusOutlined style={{ fontSize: 10 }} /> {extra.label}
        </button>
      )}
    </div>
  );
}
