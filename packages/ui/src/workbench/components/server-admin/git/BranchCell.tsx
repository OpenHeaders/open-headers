/** The branch a line's repository has checked out. */

import { BranchesOutlined } from '@ant-design/icons';
import { theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { type GitRow, repoOf } from './git-row';
import NoFact from './NoFact';

const BranchCell: React.FC<{ row: GitRow }> = ({ row }) => {
  const t = useT();
  const { token } = theme.useToken();
  const status = repoOf(row);
  if (status === null) return <NoFact />;
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
      <BranchesOutlined style={{ color: token.colorTextTertiary }} />
      {status.branch === null ? (
        <span style={{ color: token.colorTextSecondary }}>{t('workbench.serverAdmin.git.detached')}</span>
      ) : (
        <span
          title={status.branch}
          style={{ fontFamily: token.fontFamilyCode, fontSize: 12.5, overflow: 'hidden', textOverflow: 'ellipsis' }}
        >
          {status.branch}
        </span>
      )}
    </span>
  );
};

export default BranchCell;
