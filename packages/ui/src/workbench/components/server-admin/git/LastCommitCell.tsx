/** When a line's newest commit was made: how long ago over the day, as a device's last use reads. */

import { theme } from 'antd';
import type React from 'react';
import { useLocale } from '@openheaders/ui/context/LocaleContext';
import { formatAgo } from '../../../../shared/awareness/format-ago';
import { formatDay } from '../section-chrome';
import { type GitRow, lastCommitAt } from './git-row';
import NoFact from './NoFact';

const LastCommitCell: React.FC<{ row: GitRow }> = ({ row }) => {
  const { t, locale } = useLocale();
  const { token } = theme.useToken();
  const at = lastCommitAt(row);
  if (at === undefined) return <NoFact />;
  if (at === null) {
    return <span style={{ color: token.colorTextSecondary }}>{t('workbench.serverAdmin.git.noCommits')}</span>;
  }
  return (
    <div>
      <div style={{ color: token.colorText }}>{formatAgo(Date.now() - at, locale)}</div>
      <div style={{ fontSize: 12, color: token.colorTextSecondary }}>{formatDay(locale, at)}</div>
    </div>
  );
};

export default LastCommitCell;
