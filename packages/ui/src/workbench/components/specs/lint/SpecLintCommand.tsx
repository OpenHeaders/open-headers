/**
 * The Lint panel's "Command" view — the line that checks the spec's saved
 * file outside the app (`spec-lint-command`), where to run it, and its
 * copy mark. Where the spec's path is held back the line names no file,
 * and one sentence says what to type in its place.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import type React from 'react';
import SpecLintCopyBlock from './SpecLintCopyBlock';
import { specLintCommandLine } from './spec-lint-command';

export interface SpecLintCommandProps {
  /** The spec's folder, from the workspace folder's root. */
  specPath: string;
  /** The spec's root file, under the name it is saved with. */
  rootFileName: string;
}

const BLOCK_IDS = {
  block: 'spec-lint-command-line',
  held: 'spec-lint-command-held',
  copy: 'spec-lint-command-copy',
};

const SpecLintCommand: React.FC<SpecLintCommandProps> = ({ specPath, rootFileName }) => {
  const t = useT();
  const { line, namesFile } = specLintCommandLine(specPath, rootFileName);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }} data-testid="spec-lint-command">
      <span data-testid="spec-lint-command-how">{t('workbench.editors.spec.lint.command.how')}</span>
      <SpecLintCopyBlock text={line} namesFile={namesFile} ids={BLOCK_IDS} />
    </div>
  );
};

export default SpecLintCommand;
