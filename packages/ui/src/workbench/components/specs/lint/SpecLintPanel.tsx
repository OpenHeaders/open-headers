/**
 * The Lint panel — what the spec tab's Lint button opens: its name with
 * a close mark, one switch over three views, and a foot. "In this
 * editor" is what was checked here; "Command" is the line that checks
 * the spec's saved file outside the app; "CI" is the file that runs that
 * line in a provider's pipeline. The foot says whose rules check the
 * text, under every view.
 *
 * The panel is a region that takes focus itself (the button hands it
 * over when the panel opens), so the keyboard's next step is inside it.
 * It holds the view shown and the provider picked, so both stay while
 * the spec's tab is open.
 */

import { CloseOutlined } from '@ant-design/icons';
import type { SpecProblem } from '@openheaders/core/spec-problems';
import type { SpecFormat } from '@openheaders/core/types';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type { SpecRulesFile } from '@openheaders/ui/shared/hooks/readers/useSpecRulesFile';
import { Button, ConfigProvider, Segmented, theme } from 'antd';
import type React from 'react';
import { useState } from 'react';
import type { SpecRulesStanding } from '../problems/spec-rules-standing';
import SpecLintCi from './SpecLintCi';
import SpecLintCommand, { type SpecLintCommandProps } from './SpecLintCommand';
import SpecLintFoot from './SpecLintFoot';
import SpecLintHere from './SpecLintHere';
import { SPEC_LINT_CI_PROVIDER_IDS, type SpecLintCiProviderId } from './spec-lint-ci';
import { specLintHere } from './spec-lint-here';

/** Wide enough for the line of a spec the app made, under the name it was made with, on one row of its block. */
const PANEL_WIDTH = 500;

const VIEWS = [
  { id: 'here', label: 'workbench.editors.spec.lint.tab.here' },
  { id: 'command', label: 'workbench.editors.spec.lint.tab.command' },
  { id: 'ci', label: 'workbench.editors.spec.lint.tab.ci' },
] as const;

type SpecLintView = (typeof VIEWS)[number]['id'];

/** What the panel's views are told of the spec and its text. */
export interface SpecLintViewsProps extends SpecLintCommandProps {
  /** The problems the strip counts; null until the text has been read once. */
  problems: readonly SpecProblem[] | null;
  /** How the text stands to the rules on this host. */
  standing: SpecRulesStanding;
  /** Whether this host checks a text of this format against rules. */
  runHere: boolean;
  format: SpecFormat;
  /** The workspace's rules file, as far as the page knows it. */
  rulesFile: SpecRulesFile;
  /** A person asked for the rules again. */
  onCheckAgain: () => void;
  /** The workspace shown, whose folder the command's line is run in. */
  workspaceId: string | null;
}

export interface SpecLintPanelProps extends SpecLintViewsProps {
  /** The panel's own element: focus is handed to it, and read off it. */
  panelRef: React.RefObject<HTMLDivElement | null>;
  /** The panel is to close: its close mark was pressed, or a view left it for another place. */
  onClose: () => void;
}

const SpecLintPanel: React.FC<SpecLintPanelProps> = ({
  panelRef,
  onClose,
  specPath,
  rootFileName,
  problems,
  standing,
  runHere,
  format,
  rulesFile,
  onCheckAgain,
  workspaceId,
}) => {
  const { token } = theme.useToken();
  const t = useT();
  const [view, setView] = useState<SpecLintView>('here');
  const [provider, setProvider] = useState<SpecLintCiProviderId>(SPEC_LINT_CI_PROVIDER_IDS[0]);
  const here = specLintHere(problems, standing, runHere, format, rulesFile);
  const title = t('workbench.editors.spec.lint.button');

  return (
    <div
      ref={panelRef}
      tabIndex={-1}
      role="dialog"
      aria-label={title}
      style={{ width: PANEL_WIDTH, maxWidth: '80vw', outline: 'none', fontSize: 12, color: token.colorTextSecondary }}
      data-testid="spec-lint-panel"
    >
      <div style={{ display: 'flex', alignItems: 'center', padding: '10px 8px 0 16px' }}>
        <span style={{ fontSize: 13, fontWeight: 600, color: token.colorText }}>{title}</span>
        <Button
          type="text"
          size="small"
          aria-label={t('shared.action.close')}
          style={{ marginInlineStart: 'auto', color: token.colorTextTertiary }}
          icon={<CloseOutlined />}
          onClick={onClose}
          data-testid="spec-lint-close"
        />
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '10px 16px 16px' }}>
        <ConfigProvider theme={{ token: { fontSize: 12 } }}>
          <Segmented<SpecLintView>
            block
            size="small"
            value={view}
            onChange={setView}
            options={VIEWS.map(({ id, label }) => ({
              value: id,
              label: <span data-testid={`spec-lint-view-${id}`}>{t(label)}</span>,
            }))}
            data-testid="spec-lint-views"
          />
        </ConfigProvider>
        {view === 'here' && (
          <SpecLintHere
            here={here}
            standing={standing}
            onCheckAgain={onCheckAgain}
            onShowCommand={() => setView('command')}
          />
        )}
        {view === 'command' && (
          <SpecLintCommand
            specPath={specPath}
            rootFileName={rootFileName}
            workspaceId={workspaceId}
            onLeave={onClose}
          />
        )}
        {view === 'ci' && (
          <SpecLintCi
            specPath={specPath}
            rootFileName={rootFileName}
            provider={provider}
            onProviderChange={setProvider}
          />
        )}
      </div>
      <SpecLintFoot here={here} standing={standing} onCheckAgain={onCheckAgain} />
    </div>
  );
};

export default SpecLintPanel;
