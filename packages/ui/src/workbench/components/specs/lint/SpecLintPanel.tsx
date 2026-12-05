/**
 * The Lint panel — what the spec tab's Lint button opens: small tabs
 * over one body each. "In this editor" is what was checked here.
 *
 * The panel is a region that takes focus itself (the button hands it
 * over when the panel opens), so the keyboard's next step is inside it.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { Tabs } from 'antd';
import type React from 'react';
import SpecLintHere, { type SpecLintHereProps } from './SpecLintHere';

const PANEL_STYLE: React.CSSProperties = { width: 380, maxWidth: '80vw', outline: 'none' };

export interface SpecLintPanelProps extends SpecLintHereProps {
  /** The panel's own element: focus is handed to it, and read off it. */
  panelRef: React.RefObject<HTMLDivElement | null>;
}

const SpecLintPanel: React.FC<SpecLintPanelProps> = ({ panelRef, ...here }) => {
  const t = useT();
  const title = t('workbench.editors.spec.lint.button');
  return (
    <div ref={panelRef} tabIndex={-1} role="dialog" aria-label={title} style={PANEL_STYLE} data-testid="spec-lint-panel">
      <Tabs
        size="small"
        items={[
          {
            key: 'here',
            label: t('workbench.editors.spec.lint.tab.here'),
            children: <SpecLintHere {...here} />,
          },
        ]}
      />
    </div>
  );
};

export default SpecLintPanel;
