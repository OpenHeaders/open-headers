/**
 * The line under the rules' header — what the text below it is for, in
 * one sentence, there over a started text and a saved one alike. Its (i)
 * opens the app's own card: the three things a rules file does, each as
 * the line that does it, and where the rules are read.
 */

import { theme } from 'antd';
import type React from 'react';
import { useMemo } from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { type InfoPopoverContent, InfoTrigger } from '@openheaders/ui/shared/info-popover';

/** The command that reads a rules file outside the app, as a person types it. */
const LINT_COMMAND = 'oh spec lint';

const RulesFileSaysLine: React.FC = () => {
  const { token } = theme.useToken();
  const t = useT();
  const info = useMemo(
    (): InfoPopoverContent => ({
      title: t('workbench.editors.spec.rulesFile.info.title'),
      summary: t('workbench.editors.spec.rulesFile.info.summary', { command: LINT_COMMAND }),
      sections: [
        {
          heading: t('workbench.editors.spec.rulesFile.info.examples'),
          items: [
            { label: 'info-contact: off', desc: t('workbench.editors.spec.rulesFile.info.off') },
            { label: 'operation-description: error', desc: t('workbench.editors.spec.rulesFile.info.grade') },
            { label: 'api-owner: …', desc: t('workbench.editors.spec.rulesFile.info.ownRule') },
          ],
        },
      ],
    }),
    [t],
  );
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        flexShrink: 0,
        padding: '6px 12px',
        fontSize: 12,
        color: token.colorTextTertiary,
        borderBottom: `1px solid ${token.colorBorderSecondary}`,
      }}
      data-testid="rules-file-says"
    >
      <span>{t('workbench.editors.spec.rulesFile.says')}</span>
      <InfoTrigger content={info} />
    </div>
  );
};

export default RulesFileSaysLine;
