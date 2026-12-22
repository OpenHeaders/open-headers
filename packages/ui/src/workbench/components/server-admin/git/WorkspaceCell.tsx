/** What a Git line is: the workspace's mark and name over the folder it is bound to. */

import { theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { renderWorkspacePrefix } from '../../workspace/workspace-prefix';
import type { GitRow } from './git-row';

const line: React.CSSProperties = { overflow: 'hidden', textOverflow: 'ellipsis' };

const WorkspaceCell: React.FC<{ row: GitRow }> = ({ row }) => {
  const t = useT();
  const { token } = theme.useToken();
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
      {renderWorkspacePrefix(row.workspace, token, { size: 28 })}
      <div style={{ minWidth: 0 }}>
        <div style={{ ...line, fontWeight: 500, color: token.colorText }}>{row.workspace.name}</div>
        {row.folder === null ? (
          <div style={{ ...line, fontSize: 12, color: token.colorTextTertiary }}>
            {t('workbench.serverAdmin.git.noFolder')}
          </div>
        ) : (
          <div
            title={row.folder.rootDir}
            style={{ ...line, fontSize: 12, color: token.colorTextSecondary, fontFamily: token.fontFamilyCode }}
          >
            {row.folder.rootDir}
          </div>
        )}
      </div>
    </div>
  );
};

export default WorkspaceCell;
