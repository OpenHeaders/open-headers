/**
 * The Lint panel's foot — whose rules check the spec's text, under every
 * view (`spec-lint-here`): the strip's sentence where the rules checked
 * the text here, that the format has no rules, or that the workspace has
 * no rules file once the page knows; and the way to the workspace's
 * rules file where a shell hands one and the sentence is not that press
 * already. Nothing is drawn where there is nothing to say and no way to
 * hand.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { theme } from 'antd';
import type React from 'react';
import { useOpenRulesFile } from '../../../hooks/OpenRulesFileContext';
import SpecRulesLine from '../problems/SpecRulesLine';
import type { SpecRulesStanding } from '../problems/spec-rules-standing';
import SpecLintTextLink from './SpecLintTextLink';
import type { SpecLintHere } from './spec-lint-here';

interface SpecLintFootProps {
  here: SpecLintHere;
  standing: SpecRulesStanding;
  onCheckAgain: () => void;
}

const SpecLintFoot: React.FC<SpecLintFootProps> = ({ here, standing, onCheckAgain }) => {
  const { token } = theme.useToken();
  const t = useT();
  const openRulesFile = useOpenRulesFile();

  const saysWhoseRules = here.rulesSentence === 'foot';
  const saysNoRulesFile = !saysWhoseRules && here.noRulesFile;
  const handsRulesFile = here.offersRulesFile && openRulesFile !== null;
  if (!here.formatHasNoRules && !saysWhoseRules && !saysNoRulesFile && !handsRulesFile) return null;

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'baseline',
        gap: 12,
        padding: '8px 16px',
        borderTop: `1px solid ${token.colorBorderSecondary}`,
        borderEndStartRadius: token.borderRadiusLG,
        borderEndEndRadius: token.borderRadiusLG,
        background: token.colorFillQuaternary,
        fontSize: 11,
        color: token.colorTextTertiary,
      }}
      data-testid="spec-lint-foot"
    >
      {here.formatHasNoRules && (
        <span data-testid="spec-lint-no-rules">{t('workbench.editors.spec.lint.formatHasNoRules')}</span>
      )}
      {saysWhoseRules && (
        <div style={{ minWidth: 0 }}>
          <SpecRulesLine standing={standing} onCheckAgain={onCheckAgain} />
        </div>
      )}
      {saysNoRulesFile && <span data-testid="spec-lint-no-rules-file">{t('workbench.editors.spec.rulesFile.empty')}</span>}
      {handsRulesFile && (
        <SpecLintTextLink
          onClick={openRulesFile}
          testId="spec-lint-open-rules-file"
          style={{ flex: 'none', marginInlineStart: 'auto' }}
        >
          {t('workbench.shell.commandPalette.cmd.openRulesFile')}
        </SpecLintTextLink>
      )}
    </div>
  );
};

export default SpecLintFoot;
