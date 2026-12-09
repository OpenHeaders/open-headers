/**
 * The Lint panel's "In this editor" view — what was checked here, in the
 * strip's own words (`spec-lint-here`): the text's problems counted under
 * the strip's own marks, the strip's sentence where the rules gave no
 * answer here with its press that asks again, and that the rules did not
 * check the text on this host with the way to the command that does.
 */

import { CheckCircleOutlined, CloseCircleOutlined, InfoCircleOutlined, WarningOutlined } from '@ant-design/icons';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { theme } from 'antd';
import type React from 'react';
import { RULED_FORMAT_NAMES } from '../problems/ruled-format-names';
import SpecRulesLine from '../problems/SpecRulesLine';
import type { SpecRulesStanding } from '../problems/spec-rules-standing';
import SpecLintTextLink from './SpecLintTextLink';
import { SPEC_LINT_COMMAND } from './spec-lint-command';
import type { SpecLintHere as SpecLintHereFacts } from './spec-lint-here';

interface SpecLintHereProps {
  here: SpecLintHereFacts;
  /** How the text stands to the rules on this host. */
  standing: SpecRulesStanding;
  /** A person asked for the rules again. */
  onCheckAgain: () => void;
  /** A person asked for the command that checks the text. */
  onShowCommand: () => void;
}

const Counted: React.FC<{ mark: React.ReactNode; testId?: string; children: React.ReactNode }> = ({
  mark,
  testId,
  children,
}) => (
  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }} data-testid={testId}>
    {mark}
    {children}
  </span>
);

const SpecLintHere: React.FC<SpecLintHereProps> = ({ here, standing, onCheckAgain, onShowCommand }) => {
  const { token } = theme.useToken();
  const t = useT();
  const { counts } = here;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }} data-testid="spec-lint-here">
      {counts.kind !== 'nothing' && (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: '4px 14px',
            fontSize: 13,
            fontWeight: 600,
            color: token.colorText,
          }}
          data-testid="spec-lint-counts"
        >
          {counts.kind === 'clean' && (
            <Counted mark={<CheckCircleOutlined style={{ color: token.colorSuccess }} />}>
              {t('workbench.editors.spec.validation.clean')}
            </Counted>
          )}
          {counts.kind === 'checking' && t('workbench.editors.spec.rules.checking')}
          {counts.kind === 'counted' && counts.errors > 0 && (
            <Counted mark={<CloseCircleOutlined style={{ color: token.colorError }} />} testId="spec-lint-count-errors">
              {t('workbench.editors.spec.validation.errors', { count: counts.errors })}
            </Counted>
          )}
          {counts.kind === 'counted' && counts.warnings > 0 && (
            <Counted mark={<WarningOutlined style={{ color: token.colorWarning }} />} testId="spec-lint-count-warnings">
              {t('workbench.editors.spec.validation.warnings', { count: counts.warnings })}
            </Counted>
          )}
          {counts.kind === 'counted' && counts.hints > 0 && (
            <Counted
              mark={<InfoCircleOutlined style={{ color: token.colorTextTertiary }} />}
              testId="spec-lint-count-hints"
            >
              {t('workbench.editors.spec.validation.hints', { count: counts.hints })}
            </Counted>
          )}
        </div>
      )}
      {here.rulesSentence === 'counts' && (
        <div>
          <SpecRulesLine standing={standing} onCheckAgain={onCheckAgain} />
        </div>
      )}
      {here.notCheckedHere !== null && (
        <div style={{ padding: '8px 10px', borderRadius: 6, background: token.colorFillTertiary, lineHeight: '18px' }}>
          <span data-testid="spec-lint-not-checked-here">
            {t('workbench.editors.spec.lint.notCheckedHere', {
              format: RULED_FORMAT_NAMES[here.notCheckedHere],
              command: SPEC_LINT_COMMAND,
            })}
          </span>{' '}
          <SpecLintTextLink onClick={onShowCommand} testId="spec-lint-show-command">
            {t('workbench.editors.spec.lint.showCommand')}
          </SpecLintTextLink>
        </div>
      )}
    </div>
  );
};

export default SpecLintHere;
