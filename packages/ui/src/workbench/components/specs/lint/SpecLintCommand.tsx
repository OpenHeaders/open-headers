/**
 * The Lint panel's "Command" view — the line that checks the spec's saved
 * file outside the app (`spec-lint-command`), where to run it, and its
 * copy mark. Where the spec's path is held back the line names no file,
 * and one sentence says what to type in its place.
 *
 * On a host with a terminal the view runs the line itself: a press that
 * leaves the panel for a terminal tab started in the workspace's folder.
 * The line is read from that folder, so in a workspace with no folder on
 * disk the press is greyed and says why; a line that names no file has
 * no press.
 */

import { CodeOutlined } from '@ant-design/icons';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { Button, Tooltip } from 'antd';
import type React from 'react';
import { useWorkspaceGitSnapshot } from '../../../stores/git-status-store';
import { useRunOhInTerminal } from '../../panels/terminal/use-run-oh-in-terminal';
import SpecLintCopyBlock from './SpecLintCopyBlock';
import { SPEC_LINT_COMMAND, specLintCommandLine } from './spec-lint-command';

export interface SpecLintCommandProps {
  /** The spec's folder, from the workspace folder's root. */
  specPath: string;
  /** The spec's root file, under the name it is saved with. */
  rootFileName: string;
}

interface SpecLintCommandViewProps extends SpecLintCommandProps {
  /** The workspace shown, whose folder the line is run in. */
  workspaceId: string | null;
  /** The view hands the screen to the terminal: the panel closes. */
  onLeave: () => void;
}

const BLOCK_IDS = {
  block: 'spec-lint-command-line',
  held: 'spec-lint-command-held',
  copy: 'spec-lint-command-copy',
};

const SpecLintCommand: React.FC<SpecLintCommandViewProps> = ({ specPath, rootFileName, workspaceId, onLeave }) => {
  const t = useT();
  const { line, args, namesFile } = specLintCommandLine(specPath, rootFileName);
  const runOhInTerminal = useRunOhInTerminal();
  const { rootDir } = useWorkspaceGitSnapshot(runOhInTerminal === null ? null : workspaceId);

  const run = () => {
    if (runOhInTerminal === null || rootDir === null) return;
    onLeave();
    runOhInTerminal({
      args,
      cwd: rootDir,
      title: SPEC_LINT_COMMAND,
      installBody: t('workbench.editors.spec.lint.command.installBody'),
    });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }} data-testid="spec-lint-command">
      <span data-testid="spec-lint-command-how">{t('workbench.editors.spec.lint.command.how')}</span>
      <SpecLintCopyBlock text={line} namesFile={namesFile} ids={BLOCK_IDS} />
      {runOhInTerminal !== null && namesFile && (
        <Tooltip title={rootDir === null ? t('workbench.editors.spec.lint.command.noFolder') : undefined}>
          <Button
            type="primary"
            size="small"
            block
            icon={<CodeOutlined />}
            disabled={rootDir === null}
            onClick={run}
            data-testid="spec-lint-command-run"
          >
            {t('workbench.editors.spec.lint.command.run')}
          </Button>
        </Tooltip>
      )}
    </div>
  );
};

export default SpecLintCommand;
