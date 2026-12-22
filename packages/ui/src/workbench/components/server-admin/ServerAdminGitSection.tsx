/**
 * The Git page — the server's workspaces and the folder each is bound
 * to (the git-sync plan §11.5), over the gated dispatch wire: the paths
 * and the repositories live on the server's own disk.
 *
 * It is laid out as the Users page is: the editors' own header row, the
 * search where an editor's main field stands, over the page's head and a
 * bordered list that takes the height left — one line a workspace, whose
 * columns sort and filter it and whose row opens in place on that
 * workspace's repository; a server with no workspace keeps the box and
 * says so inside it (`EmptyList`). A server's only workspace stands open
 * until a row is pressed. Nothing here waits for a Save: each gesture is the
 * host's own verb, written at once.
 */

import { Spin, theme } from 'antd';
import { useState } from 'react';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import EditorHeader from '../shell/EditorHeader';
import EmptyList from './EmptyList';
import { gitFilters } from './git/git-filters';
import { rowIdOf } from './git/git-row';
import { searchRows } from './git/git-view';
import GitTable from './git/GitTable';
import OpenWorkspace from './git/OpenWorkspace';
import { useGitWorkspaces } from './git/use-git-workspaces';
import ListBox from './ListBox';
import ListSearch from './ListSearch';
import NoMatch from './NoMatch';
import { AdministrationPageHead } from './page-head';
import { ListPage } from './section-chrome';
import { SERVER_ADMIN_SECTION_MAP } from './sections';
import { useListFilters } from './use-list-filters';

const NO_ROWS = [] as const;

const ServerAdminGitSection: React.FC = () => {
  const t = useT();
  const { token } = theme.useToken();
  const { rows, seatOf } = useGitWorkspaces();
  const [query, setQuery] = useState('');
  // The row a press left open, or none; until a row is pressed, a server's only workspace stands open.
  const [pressed, setPressed] = useState<string | null | undefined>(undefined);
  const list = rows ?? NO_ROWS;
  const openId = pressed !== undefined ? pressed : list.length === 1 ? rowIdOf(list[0]) : null;
  const { shown, filterOf, clear } = useListFilters(list, searchRows(list, query), gitFilters(list, Date.now(), t));

  return (
    <div
      style={{ display: 'flex', flexDirection: 'column', height: '100%', background: token.colorBgContainer }}
      data-testid="server-admin-git"
    >
      <EditorHeader
        title={
          <ListSearch
            query={query}
            onQuery={setQuery}
            placeholder={t('workbench.serverAdmin.git.searchPlaceholder')}
            testId="server-admin-git-search"
          />
        }
      />
      <ListPage>
        <AdministrationPageHead
          trail={[t('workbench.serverAdmin.nav.organizationGroup'), t('workbench.serverAdmin.panel.git')]}
          title={t('workbench.serverAdmin.git.sectionTitle')}
          count={rows?.length}
          shown={rows === null ? undefined : shown.length}
          description={t('workbench.serverAdmin.git.description')}
        />
        {rows === null ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: 24 }}>
            <Spin size="small" />
          </div>
        ) : (
          <ListBox testId="server-admin-git-list">
            <GitTable
              rows={shown}
              openId={openId}
              onToggle={(workspaceId) => setPressed(openId === workspaceId ? null : workspaceId)}
              renderOpen={(row) => <OpenWorkspace row={row} seat={seatOf(rowIdOf(row))} />}
              filterOf={filterOf}
              empty={
                <NoMatch
                  says={t('workbench.serverAdmin.git.noMatch')}
                  onClear={() => {
                    setQuery('');
                    clear();
                  }}
                />
              }
              none={
                rows.length === 0 ? (
                  <EmptyList
                    icon={SERVER_ADMIN_SECTION_MAP.get('git')?.icon}
                    title={t('workbench.serverAdmin.git.empty')}
                  />
                ) : undefined
              }
            />
          </ListBox>
        )}
      </ListPage>
    </div>
  );
};

export default ServerAdminGitSection;
