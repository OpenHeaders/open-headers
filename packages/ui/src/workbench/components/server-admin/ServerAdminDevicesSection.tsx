/**
 * A Paired devices page — one list of the server's token ledger: the
 * devices that may connect, each by an access token of its own; the
 * sign-in sessions that are open; or the lines that ended.
 *
 * It is laid out as the Users page is: the editors' own header row —
 * the search where an editor's main field stands, and on Devices, where
 * a device is added, Generate token and Pair a device where its main
 * action stands — over the page's head and the list, whose columns sort
 * and filter it and whose row opens in place; a list with no line keeps
 * its box and says so inside it (`EmptyList`). The three pages stand over
 * one model (`use-devices-model`), so a move between them reads nothing
 * again; each opens as it is, what narrowed the last one gone. Nothing here
 * waits for a Save: a token is made, rotated or revoked at once, each
 * behind a dialog or a confirm of its own, so the header carries no
 * shell wiring. Rendering is probe-gated for honesty of affordance only
 * — the server re-gates every call as the caller per frame.
 */

import { KeyOutlined, LaptopOutlined } from '@ant-design/icons';
import { Button, Spin, theme } from 'antd';
import { useState } from 'react';
import type React from 'react';
import type { MessageKey } from '@openheaders/i18n';
import { useLocale } from '@openheaders/ui/context/LocaleContext';
import { useUiTheme } from '@openheaders/ui/context/ui-theme';
import TokenSecretModal from '../../settings/components/backend-tokens/TokenSecretModal';
import type { PairedDevicesSection } from '../../types';
import EditorHeader from '../shell/EditorHeader';
import DevicesTable from './devices/DevicesTable';
import type { DeviceEntry } from './devices/device-entry';
import { deviceFilters } from './devices/device-filters';
import { countEntries, listEntries, searchEntries } from './devices/devices-view';
import { generateAccent } from './devices/generate-accent';
import GenerateTokenDialog from './devices/GenerateTokenDialog';
import PairDeviceDialog from './devices/PairDeviceDialog';
import { type DevicesModel, useDevicesModel } from './devices/use-devices-model';
import EmptyList from './EmptyList';
import ListBox from './ListBox';
import ListSearch from './ListSearch';
import NoMatch from './NoMatch';
import { AdministrationPageHead } from './page-head';
import { ListPage } from './section-chrome';
import { PAIRED_DEVICES_PAGE_MAP } from './sections';
import { useListFilters } from './use-list-filters';

interface ListWords {
  readonly title: MessageKey;
  /** One sentence of what the list holds. */
  readonly hint: MessageKey;
  /** What the list says while it holds no line at all. */
  readonly empty: MessageKey;
  /** The way to its first line, where there is one. */
  readonly emptyHint?: MessageKey;
}

const LIST_WORDS: Record<PairedDevicesSection, ListWords> = {
  devices: {
    title: 'workbench.serverAdmin.devices.groupDevices',
    hint: 'workbench.serverAdmin.devices.devicesHint',
    empty: 'workbench.serverAdmin.devices.empty',
    emptyHint: 'workbench.serverAdmin.devices.emptyHint',
  },
  sessions: {
    title: 'workbench.serverAdmin.devices.groupSessions',
    hint: 'workbench.serverAdmin.devices.sessionsHint',
    empty: 'workbench.serverAdmin.devices.emptySessions',
  },
  ended: {
    title: 'workbench.serverAdmin.devices.countEnded',
    hint: 'workbench.serverAdmin.devices.endedHint',
    empty: 'workbench.serverAdmin.devices.emptyEnded',
  },
};

const DevicesPage: React.FC<{ list: PairedDevicesSection; model: DevicesModel }> = ({ list, model }) => {
  const { t, locale } = useLocale();
  const { token } = theme.useToken();
  const { isDarkMode } = useUiTheme();
  const { entries, writes, owners, refresh } = model;
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [pairing, setPairing] = useState(false);

  const words = LIST_WORDS[list];
  const ledger = entries ?? [];
  const total = entries === null ? undefined : countEntries(entries)[list];
  const whole = listEntries(ledger, list);
  const { shown, filterOf, clear } = useListFilters(
    whole,
    searchEntries(whole, query),
    deviceFilters(ledger, Date.now(), t, locale),
  );
  const accent = generateAccent(isDarkMode);

  return (
    <div
      style={{ display: 'flex', flexDirection: 'column', height: '100%', background: token.colorBgContainer }}
      data-testid="server-admin-devices"
    >
      <EditorHeader
        title={
          <ListSearch
            query={query}
            onQuery={setQuery}
            placeholder={t('workbench.serverAdmin.devices.searchPlaceholder')}
            testId="server-admin-devices-search"
          />
        }
        actions={
          list === 'devices' ? (
            <>
              <Button
                size="small"
                type="primary"
                icon={<KeyOutlined />}
                style={{ fontSize: 11, background: accent, borderColor: accent }}
                onClick={() => setGenerating(true)}
                data-testid="server-admin-devices-generate"
              >
                {t('workbench.settings.backendTokens.generate')}
              </Button>
              <Button
                size="small"
                type="primary"
                icon={<LaptopOutlined />}
                style={{ fontSize: 11 }}
                onClick={() => setPairing(true)}
                data-testid="server-admin-devices-pair"
              >
                {t('workbench.settings.backendTokens.pairDevice')}
              </Button>
            </>
          ) : undefined
        }
      />
      <ListPage>
        <AdministrationPageHead
          trail={[
            t('workbench.serverAdmin.nav.organizationGroup'),
            t('workbench.serverAdmin.panel.devices'),
            t(words.title),
          ]}
          title={t(words.title)}
          count={total}
          shown={total === undefined ? undefined : shown.length}
          description={t(words.hint)}
        />
        {total === undefined ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: 24 }}>
            <Spin size="small" />
          </div>
        ) : (
          <ListBox testId={`server-admin-devices-list-${list}`}>
            <DevicesTable
              entries={shown}
              openId={openId}
              onToggle={(id: string) => setOpenId((open) => (open === id ? null : id))}
              rotatingId={writes.rotatingId}
              onRotate={(entry: DeviceEntry) => void writes.rotate(entry.row)}
              onRevoke={(entry: DeviceEntry) => void writes.revoke(entry.id, entry.group)}
              filterOf={filterOf}
              empty={
                <NoMatch
                  says={t('workbench.serverAdmin.devices.noMatch')}
                  onClear={() => {
                    setQuery('');
                    clear();
                  }}
                />
              }
              none={
                total === 0 ? (
                  <EmptyList
                    icon={PAIRED_DEVICES_PAGE_MAP.get(list)?.icon}
                    title={t(words.empty)}
                    sentence={words.emptyHint === undefined ? undefined : t(words.emptyHint)}
                  />
                ) : undefined
              }
            />
          </ListBox>
        )}
      </ListPage>
      <GenerateTokenDialog
        open={generating}
        owners={owners}
        onGenerate={writes.make}
        onClose={() => setGenerating(false)}
      />
      <TokenSecretModal made={writes.made} onClose={writes.dismissMade} />
      <PairDeviceDialog
        open={pairing}
        owners={owners}
        entries={entries}
        onPaired={() => void refresh()}
        onClose={() => {
          setPairing(false);
          void refresh();
        }}
      />
    </div>
  );
};

const ServerAdminDevicesSection: React.FC<{ list: PairedDevicesSection }> = ({ list }) => {
  const model = useDevicesModel();
  return <DevicesPage key={list} list={list} model={model} />;
};

export default ServerAdminDevicesSection;
