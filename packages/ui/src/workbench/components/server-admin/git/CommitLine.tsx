/**
 * A commit on one line — its short id, its subject, who made it and how
 * long ago — and, where the whole log is listed, who else wrote it and
 * the files it changed under it, each leading to that file's history.
 */

import type { WorkspaceTreeLogEntryWire } from '@openheaders/core/bridge';
import { Button, theme } from 'antd';
import type React from 'react';
import { useLocale } from '@openheaders/ui/context/LocaleContext';
import { formatAgo } from '../../../../shared/awareness/format-ago';
import { shortSha } from '../../panels/git/short-sha';

const CommitLine: React.FC<{
  entry: WorkspaceTreeLogEntryWire;
  /** With its co-authors and its files; none for the line alone. */
  files?: { loadingPath: string | null; onOpen: (path: string) => void };
}> = ({ entry, files }) => {
  const { t, locale } = useLocale();
  const { token } = theme.useToken();
  const quiet = { fontSize: 12, color: token.colorTextSecondary };
  return (
    <li style={{ padding: '2px 0' }} data-testid="git-pane-history-entry">
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, minHeight: 22 }}>
        <span style={{ flex: 'none', fontFamily: token.fontFamilyCode, fontSize: 11, color: token.colorTextSecondary }}>
          {shortSha(entry.sha)}
        </span>
        <span
          title={entry.subject}
          style={{
            flex: 1,
            minWidth: 0,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            color: token.colorText,
          }}
        >
          {entry.subject}
        </span>
        <span style={{ ...quiet, flex: 'none' }}>
          {t('workbench.settings.gitPane.git.history.authorLine', {
            author: entry.authorName,
            date: formatAgo(Date.now() - Date.parse(entry.authoredAt), locale),
          })}
        </span>
      </div>
      {files !== undefined && entry.coAuthors.length > 0 && (
        <div style={quiet}>
          {t('workbench.settings.gitPane.git.history.coAuthors', { authors: entry.coAuthors.join(', ') })}
        </div>
      )}
      {files !== undefined && entry.files.length > 0 && (
        <ul style={{ listStyle: 'none', margin: '0 0 4px', padding: 0 }}>
          {entry.files.map((file) => (
            <li key={file.path}>
              <Button
                type="link"
                size="small"
                loading={files.loadingPath === file.path}
                onClick={() => files.onOpen(file.path)}
                style={{ padding: 0, height: 'auto', fontSize: 11 }}
                data-testid="git-pane-history-file"
              >
                <span style={{ fontFamily: token.fontFamilyCode }}>
                  {file.status} {file.path}
                </span>
              </Button>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
};

export default CommitLine;
