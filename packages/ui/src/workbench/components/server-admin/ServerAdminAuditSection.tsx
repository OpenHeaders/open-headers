/**
 * The Audit page — the server's audit log: every permission decision it
 * makes and each device admission, newest first.
 *
 * It is laid out as the Users page is: the editors' own header row over
 * the page's head and a bordered list that takes the height left, one
 * line a row, whose row opens in place. The log is the server's, read a
 * part at a time (`use-audit-log`), so the page differs where that
 * shows: the search in the header row is the server's to answer, over
 * the whole log and after a pause in the typing, and stands there only
 * where the server says it narrows by one; a head's funnel narrows by
 * one value, the When head's by how far back, and the server reads
 * again; the count says "100+" until the log's end is read; and the list
 * reads on as its end nears. Refresh reads from
 * the newest line again, and Export hands over the whole narrowed log as
 * a file. A log with no line keeps its box and says so inside it
 * (`EmptyList`); a log that could not be read says why in place of its
 * list.
 *
 * A user's name and a workspace's are the directory's and the server's
 * projection as they stand now (§9.3): a line keeps the IDs.
 */

import { DownloadOutlined } from '@ant-design/icons';
import { Button, Spin, Typography, theme } from 'antd';
import { useCallback, useEffect, useState } from 'react';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { RefreshIcon } from '../../../shared/icons';
import EditorHeader from '../shell/EditorHeader';
import AuditFoot from './audit/AuditFoot';
import AuditTable from './audit/AuditTable';
import { auditHeadFilters } from './audit/audit-filters';
import type { AuditLine } from './audit/audit-line';
import OpenAuditLine from './audit/OpenAuditLine';
import { useAuditExport } from './audit/use-audit-export';
import { useAuditLog } from './audit/use-audit-log';
import EmptyList from './EmptyList';
import ListBox from './ListBox';
import ListSearch from './ListSearch';
import NoMatch from './NoMatch';
import { AdministrationPageHead } from './page-head';
import { ListPage } from './section-chrome';
import { SERVER_ADMIN_SECTION_MAP } from './sections';
import { useServerDirectory } from './use-server-directory';

const NO_USERS = [] as const;
const NO_WORKSPACES = [] as const;
/** How long the typing rests before the server is asked: a read of the log is not made for every letter. */
const SEARCH_PAUSE_MS = 250;

const ServerAdminAuditSection: React.FC = () => {
  const t = useT();
  const { token } = theme.useToken();
  const { users, serverWorkspaces, workspaceOf } = useServerDirectory(true);
  const directory = users ?? NO_USERS;
  const workspaces = serverWorkspaces ?? NO_WORKSPACES;
  const names = { users: directory, workspaces, t };
  const log = useAuditLog(names);
  const exported = useAuditExport(log.filters, names);
  const [openId, setOpenId] = useState<string | null>(null);
  const [query, setQuery] = useState('');

  const { narrow } = log;
  useEffect(() => {
    const sought = query.trim();
    const asked = setTimeout(() => narrow({ search: sought === '' ? undefined : sought }), SEARCH_PAUSE_MS);
    return () => clearTimeout(asked);
  }, [query, narrow]);
  const clear = (): void => {
    setQuery('');
    log.clear();
  };

  const userOf = useCallback((userId: string) => directory.find((user) => user.userId === userId), [directory]);
  const heads = auditHeadFilters(log.filters, narrow, directory, workspaces, t);
  const renderOpen = useCallback(
    (line: AuditLine) => (
      <OpenAuditLine
        line={line}
        user={userOf(line.actorUserId)}
        workspace={line.workspaceId === undefined ? undefined : workspaceOf(line.workspaceId)}
      />
    ),
    [userOf, workspaceOf],
  );
  const { lines } = log;
  const error = log.error ?? exported.error;
  // A first part that could not be read leaves no list to draw: the page says why, and Refresh reads again.
  const unread = log.error !== null && lines !== null && lines.length === 0;

  return (
    <div
      style={{ display: 'flex', flexDirection: 'column', height: '100%', background: token.colorBgContainer }}
      data-testid="server-admin-audit"
    >
      <EditorHeader
        title={
          log.searchable && (
            <ListSearch
              query={query}
              onQuery={setQuery}
              placeholder={t('workbench.serverAdmin.audit.searchPlaceholder')}
              testId="server-admin-audit-search"
            />
          )
        }
        actions={
          <>
            <Button
              size="small"
              icon={<RefreshIcon />}
              style={{ fontSize: 11 }}
              onClick={log.refresh}
              data-testid="server-admin-audit-refresh"
            >
              {t('workbench.serverAdmin.audit.refresh')}
            </Button>
            <Button
              size="small"
              icon={<DownloadOutlined />}
              style={{ fontSize: 11 }}
              onClick={() => void exported.exportNow()}
              loading={exported.exporting}
              disabled={lines === null || lines.length === 0}
              data-testid="server-admin-audit-export"
            >
              {t('workbench.serverAdmin.audit.exportJsonl')}
            </Button>
          </>
        }
      />
      <ListPage>
        <AdministrationPageHead
          trail={[t('workbench.serverAdmin.nav.organizationGroup'), t('workbench.serverAdmin.panel.audit')]}
          title={t('workbench.serverAdmin.panel.audit')}
          count={unread ? undefined : lines?.length}
          more={log.more}
          description={t('workbench.serverAdmin.audit.description')}
        />
        {error !== null && (
          <Typography.Text
            type="danger"
            style={{ fontSize: 12, display: 'block', marginBottom: 8 }}
            data-testid="server-admin-audit-error"
          >
            {error}
          </Typography.Text>
        )}
        {lines === null ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: 24 }}>
            <Spin size="small" />
          </div>
        ) : unread ? null : (
          <ListBox testId="server-admin-audit-list">
            <AuditTable
              lines={lines}
              userOf={userOf}
              workspaceOf={workspaceOf}
              openId={openId}
              onToggle={(id) => setOpenId((open) => (open === id ? null : id))}
              renderOpen={renderOpen}
              filterOf={(column) => heads[column]}
              onNearEnd={log.readOn}
              empty={<NoMatch says={t('workbench.serverAdmin.audit.noMatch')} onClear={clear} />}
              none={
                lines.length === 0 && !log.narrowed ? (
                  <EmptyList
                    icon={SERVER_ADMIN_SECTION_MAP.get('audit')?.icon}
                    title={t('workbench.serverAdmin.audit.empty')}
                  />
                ) : undefined
              }
            />
            <AuditFoot lines={lines.length} more={log.more} reading={log.reading} />
          </ListBox>
        )}
      </ListPage>
    </div>
  );
};

export default ServerAdminAuditSection;
