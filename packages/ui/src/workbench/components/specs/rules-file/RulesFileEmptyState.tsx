/**
 * The rules file's tab where the workspace has no rules file — the app's
 * empty mark, one sentence and, for a person who may save one, the
 * button that starts it.
 */

import { Button, Empty } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';

interface RulesFileEmptyStateProps {
  /** Whether the person is offered the start of a rules file. */
  mayStart: boolean;
  onStart: () => void;
}

const RulesFileEmptyState: React.FC<RulesFileEmptyStateProps> = ({ mayStart, onStart }) => {
  const t = useT();
  return (
    <div
      style={{ flex: 1, minHeight: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
      data-testid="rules-file-empty"
    >
      <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('workbench.editors.spec.rulesFile.empty')}>
        {mayStart && (
          <Button size="small" type="primary" onClick={onStart} data-testid="rules-file-start">
            {t('workbench.editors.spec.rulesFile.start')}
          </Button>
        )}
      </Empty>
    </div>
  );
};

export default RulesFileEmptyState;
