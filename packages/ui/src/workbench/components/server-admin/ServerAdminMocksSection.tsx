/**
 * The Mocks page — every mock that runs on the server, whichever
 * workspace it belongs to (the mocks plan — what an administrator
 * reads), over the gated dispatch wire.
 *
 * It is laid out as the other list pages are: the editors' own header
 * row with the search, the page's head and a bordered list that takes
 * the height left — one line a mock, whose columns sort and filter it,
 * with Stop at the line's end. While no mock runs the list keeps its box
 * and says so inside it (`EmptyList`); a server with no address for
 * mocks takes none, and says that instead. The list follows the server:
 * it is read again whenever what runs there changes. Nothing here waits
 * for a Save: Stop is the server's own verb, written at once.
 */

import { App as AntApp, Spin, theme } from 'antd';
import { useState } from 'react';
import type React from 'react';
import { useLocale } from '@openheaders/ui/context/LocaleContext';
import EditorHeader from '../shell/EditorHeader';
import EmptyList from './EmptyList';
import ListBox from './ListBox';
import ListSearch from './ListSearch';
import MocksTable from './mocks/MocksTable';
import { mockFilters } from './mocks/mock-filters';
import { lineIdOf, type MockLine } from './mocks/mock-line';
import { searchLines } from './mocks/mocks-view';
import { useServerMocks } from './mocks/use-server-mocks';
import NoMatch from './NoMatch';
import { AdministrationPageHead } from './page-head';
import { ListPage } from './section-chrome';
import { SERVER_ADMIN_SECTION_MAP } from './sections';
import { useListFilters } from './use-list-filters';

const NO_LINES = [] as const;

const ServerAdminMocksSection: React.FC = () => {
  const { t, locale } = useLocale();
  const { token } = theme.useToken();
  const { message } = AntApp.useApp();
  const { lines, hasAddress, stop } = useServerMocks();
  const [query, setQuery] = useState('');
  const [stoppingId, setStoppingId] = useState<string | null>(null);
  const list = lines ?? NO_LINES;
  const { shown, filterOf, clear } = useListFilters(
    list,
    searchLines(list, query),
    mockFilters(list, Date.now(), t, locale),
  );

  const pressStop = async (line: MockLine): Promise<void> => {
    setStoppingId(lineIdOf(line));
    const stopped = await stop(line);
    setStoppingId(null);
    if (stopped.ok) message.success(t('workbench.serverAdmin.mocks.stopped', { name: line.mock.name }));
    else message.error(t('workbench.serverAdmin.mocks.stopFailed', { message: stopped.error }));
  };

  return (
    <div
      style={{ display: 'flex', flexDirection: 'column', height: '100%', background: token.colorBgContainer }}
      data-testid="server-admin-mocks"
    >
      <EditorHeader
        title={
          <ListSearch
            query={query}
            onQuery={setQuery}
            placeholder={t('workbench.serverAdmin.mocks.searchPlaceholder')}
            testId="server-admin-mocks-search"
          />
        }
      />
      <ListPage>
        <AdministrationPageHead
          trail={[t('workbench.serverAdmin.nav.organizationGroup'), t('workbench.serverAdmin.panel.mocks')]}
          title={t('workbench.serverAdmin.panel.mocks')}
          count={lines?.length}
          shown={lines === null ? undefined : shown.length}
          description={t('workbench.serverAdmin.mocks.description')}
        />
        {lines === null ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: 24 }}>
            <Spin size="small" />
          </div>
        ) : (
          <ListBox testId="server-admin-mocks-list">
            <MocksTable
              lines={shown}
              stoppingId={stoppingId}
              onStop={(line) => void pressStop(line)}
              filterOf={filterOf}
              empty={
                <NoMatch
                  says={t('workbench.serverAdmin.mocks.noMatch')}
                  onClear={() => {
                    setQuery('');
                    clear();
                  }}
                />
              }
              none={
                lines.length === 0 ? (
                  <EmptyList
                    icon={SERVER_ADMIN_SECTION_MAP.get('mocks')?.icon}
                    title={t(
                      hasAddress ? 'workbench.serverAdmin.mocks.empty' : 'workbench.serverAdmin.mocks.noAddress',
                    )}
                    sentence={t(
                      hasAddress
                        ? 'workbench.serverAdmin.mocks.emptyHint'
                        : 'workbench.serverAdmin.mocks.noAddressHint',
                    )}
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

export default ServerAdminMocksSection;
