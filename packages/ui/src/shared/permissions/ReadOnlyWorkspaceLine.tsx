/**
 * The one line a person reads where they may change a draft and not
 * save it — drawn under an editor's header, always, while the person
 * does not hold the save.
 */

import { Alert } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';

export const ReadOnlyWorkspaceLine: React.FC<{ className?: string }> = ({ className }) => {
  const t = useT();
  return (
    <Alert
      type="info"
      showIcon
      banner
      className={className}
      data-read-only-workspace="true"
      title={t('shared.permissions.readOnlyLine')}
    />
  );
};
