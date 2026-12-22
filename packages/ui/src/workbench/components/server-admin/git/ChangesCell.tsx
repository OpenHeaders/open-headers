/** How much work waits to be committed on a line. */

import { theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { type GitRow, repoOf } from './git-row';
import NoFact from './NoFact';

const ChangesCell: React.FC<{ row: GitRow }> = ({ row }) => {
  const t = useT();
  const { token } = theme.useToken();
  const status = repoOf(row);
  if (status === null) return <NoFact />;
  const dirty = status.dirtyFiles ?? 0;
  return dirty === 0 ? (
    <span style={{ color: token.colorTextSecondary }}>{t('workbench.serverAdmin.git.clean')}</span>
  ) : (
    <span style={{ color: token.colorText }}>{t('workbench.serverAdmin.git.uncommitted', { count: dirty })}</span>
  );
};

export default ChangesCell;
