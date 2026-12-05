/**
 * The Lint panel — what the spec tab's Lint button opens: small tabs
 * over one body each. "In this editor" is what was checked here;
 * "Command" is the line that checks the spec's saved file outside the
 * app; "CI" is the file that runs that line in a provider's pipeline.
 *
 * The panel is a region that takes focus itself (the button hands it
 * over when the panel opens), so the keyboard's next step is inside it.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { Tabs } from 'antd';
import type React from 'react';
import SpecLintCi from './SpecLintCi';
import SpecLintCommand, { type SpecLintCommandProps } from './SpecLintCommand';
import SpecLintHere, { type SpecLintHereProps } from './SpecLintHere';

const PANEL_STYLE: React.CSSProperties = { width: 380, maxWidth: '80vw', outline: 'none' };

/** What the panel's tabs are told of the spec and its text. */
export interface SpecLintTabsProps extends SpecLintHereProps, SpecLintCommandProps {}

export interface SpecLintPanelProps extends SpecLintTabsProps {
  /** The panel's own element: focus is handed to it, and read off it. */
  panelRef: React.RefObject<HTMLDivElement | null>;
}

const SpecLintPanel: React.FC<SpecLintPanelProps> = ({ panelRef, specPath, rootFileName, ...here }) => {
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
          {
            key: 'command',
            label: t('workbench.editors.spec.lint.tab.command'),
            children: <SpecLintCommand specPath={specPath} rootFileName={rootFileName} />,
          },
          {
            key: 'ci',
            label: t('workbench.editors.spec.lint.tab.ci'),
            children: <SpecLintCi specPath={specPath} rootFileName={rootFileName} />,
          },
        ]}
      />
    </div>
  );
};

export default SpecLintPanel;
