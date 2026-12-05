/**
 * The Lint panel's "In this editor" tab — what was checked here, in the
 * strip's own words (`spec-lint-here`): the text's problems counted, the
 * strip's sentence of the rules with its presses, that the rules did not
 * check the text on this host and the command that does, that a format
 * has no rules, and the way to the workspace's rules file where a shell
 * hands one.
 */

import type { SpecProblem } from '@openheaders/core/spec-problems';
import type { SpecFormat } from '@openheaders/core/types';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type { SpecRulesFile } from '@openheaders/ui/shared/hooks/readers/useSpecRulesFile';
import { Button, Typography, theme } from 'antd';
import type React from 'react';
import { useOpenRulesFile } from '../../../hooks/OpenRulesFileContext';
import { RULED_FORMAT_NAMES } from '../problems/ruled-format-names';
import SpecRulesLine from '../problems/SpecRulesLine';
import type { SpecRulesStanding } from '../problems/spec-rules-standing';
import { SPEC_LINT_COMMAND } from './spec-lint-command';
import { type SpecLintCounts, specLintHere } from './spec-lint-here';

export interface SpecLintHereProps {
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
}

const SpecLintHere: React.FC<SpecLintHereProps> = ({ problems, standing, runHere, format, rulesFile, onCheckAgain }) => {
  const { token } = theme.useToken();
  const t = useT();
  const openRulesFile = useOpenRulesFile();
  const here = specLintHere(problems, standing, runHere, format, rulesFile);

  const countsLine = (counts: SpecLintCounts): string | null => {
    switch (counts.kind) {
      case 'nothing':
        return null;
      case 'clean':
        return t('workbench.editors.spec.validation.clean');
      case 'checking':
        return t('workbench.editors.spec.rules.checking');
      case 'counted':
        return [
          counts.errors > 0 ? t('workbench.editors.spec.validation.errors', { count: counts.errors }) : null,
          counts.warnings > 0 ? t('workbench.editors.spec.validation.warnings', { count: counts.warnings }) : null,
          counts.hints > 0 ? t('workbench.editors.spec.validation.hints', { count: counts.hints }) : null,
        ]
          .filter((part) => part !== null)
          .join(' · ');
    }
  };
  const counts = countsLine(here.counts);

  return (
    <div
      style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12, color: token.colorTextSecondary }}
      data-testid="spec-lint-here"
    >
      {counts !== null && (
        <Typography.Text strong style={{ fontSize: 12 }} data-testid="spec-lint-counts">
          {counts}
        </Typography.Text>
      )}
      {problems !== null && (
        <div>
          <SpecRulesLine standing={standing} onCheckAgain={onCheckAgain} />
        </div>
      )}
      {here.notCheckedHere !== null && (
        <span data-testid="spec-lint-not-checked-here">
          {t('workbench.editors.spec.lint.notCheckedHere', {
            format: RULED_FORMAT_NAMES[here.notCheckedHere],
            command: SPEC_LINT_COMMAND,
          })}
        </span>
      )}
      {here.formatHasNoRules && (
        <span data-testid="spec-lint-no-rules">{t('workbench.editors.spec.lint.formatHasNoRules')}</span>
      )}
      {here.noRulesFile && (
        <span data-testid="spec-lint-no-rules-file">{t('workbench.editors.spec.rulesFile.empty')}</span>
      )}
      {here.offersRulesFile && openRulesFile !== null && (
        <div>
          <Button size="small" style={{ fontSize: 11 }} onClick={openRulesFile} data-testid="spec-lint-open-rules-file">
            {t('workbench.shell.commandPalette.cmd.openRulesFile')}
          </Button>
        </div>
      )}
    </div>
  );
};

export default SpecLintHere;
