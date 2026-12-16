/**
 * Paired devices domain tab body — the server's token ledger: the
 * devices that may connect, each by an access token of its own, and the
 * sign-in sessions that are open.
 *
 * The page is laid out as the Users page is: the editors' own header
 * row — the search where an editor's main field stands, Generate token
 * and Pair a device where its main action stands — over a scrolling
 * column that holds the four counts and a bordered list for each of the
 * two kinds that may still connect, then one of the lines that ended,
 * whose row opens in place. It composes the pieces under `devices/` over the page's
 * model (`use-devices-model`). Nothing here waits for a Save: a token is
 * made, rotated or revoked at once, each behind a dialog or a confirm of
 * its own, so the header carries no shell wiring. Rendering is
 * probe-gated for honesty of affordance only — the server re-gates every
 * call as the caller per frame.
 */

import { KeyOutlined, LaptopOutlined, LinkOutlined, LoginOutlined, StopOutlined } from '@ant-design/icons';
import { Button, Spin, Typography, theme } from 'antd';
import { useState } from 'react';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import TokenSecretModal from '../../settings/components/backend-tokens/TokenSecretModal';
import EditorHeader from '../shell/EditorHeader';
import DevicesCounts from './devices/DevicesCounts';
import DevicesTable from './devices/DevicesTable';
import DevicesToolbar from './devices/DevicesToolbar';
import { type DeviceEntry, isEnded } from './devices/device-entry';
import { compareEnded, countEntries, type DevicesShown, listEntries } from './devices/devices-view';
import GenerateTokenDialog from './devices/GenerateTokenDialog';
import PairDeviceDialog from './devices/PairDeviceDialog';
import { useDevicesModel } from './devices/use-devices-model';
import ListGroup from './ListGroup';
import { AdministrationPageHead } from './page-head';
import { PageColumn } from './section-chrome';

const PAGE_WIDTH = 960;

const ServerAdminDevicesSection: React.FC = () => {
  const t = useT();
  const { token } = theme.useToken();
  const { entries, writes, owners, refresh } = useDevicesModel();
  const [query, setQuery] = useState('');
  const [shown, setShown] = useState<DevicesShown>('everything');
  const [openId, setOpenId] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [pairing, setPairing] = useState(false);

  const counts = entries === null ? null : countEntries(entries);
  const listed = entries === null ? [] : listEntries(entries, query, shown);
  const live = listed.filter((entry) => !isEnded(entry));
  const devices = live.filter((entry) => entry.group === 'device');
  const sessions = live.filter((entry) => entry.group === 'session');
  const ended = listed.filter(isEnded).sort(compareEnded);
  const tableProps = {
    openId,
    onToggle: (id: string) => setOpenId((open) => (open === id ? null : id)),
    rotatingId: writes.rotatingId,
    onRotate: (entry: DeviceEntry) => void writes.rotate(entry.row),
    onRevoke: (entry: DeviceEntry) => void writes.revoke(entry.id, entry.group),
  };

  return (
    <div
      style={{ display: 'flex', flexDirection: 'column', height: '100%', background: token.colorBgContainer }}
      data-testid="server-admin-devices"
    >
      <EditorHeader
        title={<DevicesToolbar query={query} onQuery={setQuery} />}
        actions={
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
        }
      />
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
        <PageColumn maxWidth={PAGE_WIDTH}>
          <AdministrationPageHead
            trail={[t('workbench.serverAdmin.nav.organizationGroup'), t('workbench.serverAdmin.panel.devices')]}
            title={t('workbench.serverAdmin.panel.devices')}
            count={counts?.devices}
            description={t('workbench.serverAdmin.devices.description')}
          />
          {entries === null || counts === null ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: 24 }}>
              <Spin size="small" />
            </div>
          ) : entries.length === 0 ? (
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              {t('workbench.serverAdmin.devices.empty')}
            </Typography.Text>
          ) : (
            <>
              <DevicesCounts counts={counts} shown={shown} onShown={setShown} />
              {listed.length === 0 && (
                <Typography.Text type="secondary" style={{ fontSize: 12 }} data-testid="server-admin-devices-no-match">
                  {t('workbench.serverAdmin.devices.noMatch')}
                </Typography.Text>
              )}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {devices.length > 0 && (
                  <ListGroup
                    title={t('workbench.serverAdmin.devices.groupDevices')}
                    hint={t('workbench.serverAdmin.devices.devicesHint')}
                    icon={<LaptopOutlined />}
                    testId="server-admin-devices-group-device"
                  >
                    <DevicesTable group="device" entries={devices} {...tableProps} />
                  </ListGroup>
                )}
                {sessions.length > 0 && (
                  <ListGroup
                    title={t('workbench.serverAdmin.devices.groupSessions')}
                    hint={t('workbench.serverAdmin.devices.sessionsHint')}
                    icon={<LoginOutlined />}
                    testId="server-admin-devices-group-session"
                  >
                    <DevicesTable group="session" entries={sessions} {...tableProps} />
                  </ListGroup>
                )}
                {ended.length > 0 && (
                  <ListGroup
                    title={t('workbench.serverAdmin.devices.countEnded')}
                    hint={t('workbench.serverAdmin.devices.endedHint')}
                    icon={<StopOutlined />}
                    testId="server-admin-devices-group-ended"
                  >
                    <DevicesTable group="device" entries={ended} {...tableProps} />
                  </ListGroup>
                )}
              </div>
            </>
          )}
        </PageColumn>
      </div>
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

export default ServerAdminDevicesSection;
