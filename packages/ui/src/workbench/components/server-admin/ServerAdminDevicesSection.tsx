/**
 * A Paired devices page — one list of the server's token ledger: the
 * devices that may connect, each by an access token of its own; the
 * sign-in sessions that are open; or the lines that ended.
 *
 * It is laid out as the Users page is: the editors' own header row —
 * the search where an editor's main field stands, what is connected now
 * beside it, and on Devices, where a device is added, Generate token
 * and Pair a device where its main action stands — over the page's head
 * and the list, whose row opens in place. The three pages stand over
 * one model (`use-devices-model`), so a move between them reads nothing
 * again; each opens as it is, what narrowed the last one gone. Nothing here
 * waits for a Save: a token is made, rotated or revoked at once, each
 * behind a dialog or a confirm of its own, so the header carries no
 * shell wiring. Rendering is probe-gated for honesty of affordance only
 * — the server re-gates every call as the caller per frame.
 */

import { KeyOutlined, LinkOutlined } from '@ant-design/icons';
import { Button, Spin, Typography, theme } from 'antd';
import { useState } from 'react';
import type React from 'react';
import type { MessageKey } from '@openheaders/i18n';
import { useT } from '@openheaders/ui/context/LocaleContext';
import TokenSecretModal from '../../settings/components/backend-tokens/TokenSecretModal';
import type { PairedDevicesSection } from '../../types';
import EditorHeader from '../shell/EditorHeader';
import DevicesTable from './devices/DevicesTable';
import DevicesToolbar from './devices/DevicesToolbar';
import type { DeviceEntry } from './devices/device-entry';
import { countConnected, countEntries, listEntries } from './devices/devices-view';
import GenerateTokenDialog from './devices/GenerateTokenDialog';
import PairDeviceDialog from './devices/PairDeviceDialog';
import { type DevicesModel, useDevicesModel } from './devices/use-devices-model';
import ListBox from './ListBox';
import { AdministrationPageHead } from './page-head';
import { ListPage } from './section-chrome';

interface ListWords {
  readonly title: MessageKey;
  /** One sentence of what the list holds. */
  readonly hint: MessageKey;
  /** What the page says while its list holds no line at all. */
  readonly empty: MessageKey;
}

const LIST_WORDS: Record<PairedDevicesSection, ListWords> = {
  devices: {
    title: 'workbench.serverAdmin.devices.groupDevices',
    hint: 'workbench.serverAdmin.devices.devicesHint',
    empty: 'workbench.serverAdmin.devices.empty',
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
  const t = useT();
  const { token } = theme.useToken();
  const { entries, writes, owners, refresh } = model;
  const [query, setQuery] = useState('');
  const [connectedOnly, setConnectedOnly] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [pairing, setPairing] = useState(false);

  const words = LIST_WORDS[list];
  const mayConnect = list !== 'ended';
  const total = entries === null ? undefined : countEntries(entries)[list];
  const listed =
    entries === null ? [] : listEntries(entries, list, { query, connectedOnly: connectedOnly && mayConnect });

  return (
    <div
      style={{ display: 'flex', flexDirection: 'column', height: '100%', background: token.colorBgContainer }}
      data-testid="server-admin-devices"
    >
      <EditorHeader
        title={
          <DevicesToolbar
            query={query}
            onQuery={setQuery}
            connected={
              mayConnect
                ? { count: countConnected(entries ?? [], list), only: connectedOnly, onOnly: setConnectedOnly }
                : null
            }
          />
        }
        actions={
          list === 'devices' ? (
            <>
              <Button
                size="small"
                icon={<KeyOutlined />}
                style={{ fontSize: 11 }}
                onClick={() => setGenerating(true)}
                data-testid="server-admin-devices-generate"
              >
                {t('workbench.settings.backendTokens.generate')}
              </Button>
              <Button
                size="small"
                type="primary"
                icon={<LinkOutlined />}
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
          description={t(words.hint)}
        />
        {total === undefined ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: 24 }}>
            <Spin size="small" />
          </div>
        ) : total === 0 ? (
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            {t(words.empty)}
          </Typography.Text>
        ) : (
          <ListBox testId={`server-admin-devices-list-${list}`}>
            <DevicesTable
              entries={listed}
              openId={openId}
              onToggle={(id: string) => setOpenId((open) => (open === id ? null : id))}
              rotatingId={writes.rotatingId}
              onRotate={(entry: DeviceEntry) => void writes.rotate(entry.row)}
              onRevoke={(entry: DeviceEntry) => void writes.revoke(entry.id, entry.group)}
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
