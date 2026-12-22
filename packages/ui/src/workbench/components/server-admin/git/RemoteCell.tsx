/**
 * How a line's branch stands against its remote branch, as a dot and a
 * word over that branch's name: in step with it, apart from it, or
 * tracking none.
 */

import { Badge, theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { type GitRow, remoteStateOf, repoOf } from './git-row';
import NoFact from './NoFact';
import { remoteWord } from './remote-word';

const RemoteCell: React.FC<{ row: GitRow }> = ({ row }) => {
  const t = useT();
  const { token } = theme.useToken();
  const status = repoOf(row);
  if (status === null) return <NoFact />;
  const state = remoteStateOf(status);
  const word = remoteWord(status, t);
  return (
    <div style={{ minWidth: 0 }} data-testid={`server-admin-git-remote-${row.workspace.id}`} data-state={state}>
      {state === 'sync' ? (
        <Badge status="success" text={word} />
      ) : state === 'none' ? (
        <Badge status="default" text={<span style={{ color: token.colorTextSecondary }}>{word}</span>} />
      ) : (
        <Badge status="warning" text={word} />
      )}
      {status.upstream !== null && (
        <div
          title={status.upstream}
          style={{
            fontSize: 12,
            color: token.colorTextSecondary,
            fontFamily: token.fontFamilyCode,
            paddingInlineStart: 14,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {status.upstream}
        </div>
      )}
    </div>
  );
};

export default RemoteCell;
