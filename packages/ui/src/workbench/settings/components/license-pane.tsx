/**
 * LicensePane — right-pane renderer for the License category (desktop
 * + served web). Renders the entitlement snapshot the host's license
 * slot pushes (`licenseUpdated`) and drives the `oh.daemon.license.*`
 * admin RPCs. The UI renders state and never gates — degradation itself
 * lives in the seat gate (the licensing plan §3.3/§4). A host with no
 * server-admin plane (the extension) has no slot to ask: the category's
 * pane there is the desktop teaser.
 */

import { hostBridge } from '@openheaders/core/bridge';
import { getCapability, hasCapability } from '@openheaders/core/capabilities';
import {
  FREE_SEAT_LIMIT,
  type LicenseInvalidReason,
  type LicenseSnapshot,
  seatLimitFromLicenseSnapshot,
} from '@openheaders/core/licensing';
import type { TelemetryMonetizationSurface } from '@openheaders/core/telemetry';
import type { MessageKey } from '@openheaders/i18n';
import { Alert, App as AntApp, Button, Input, Popconfirm, Progress, Tag, theme, Upload } from 'antd';
import type React from 'react';
import { useEffect, useState } from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { DesktopTeaser } from '@openheaders/ui/shared/desktop-teaser';
import { getCurrentHost } from '../../../shared/host-vocabulary';
import { noteUpgradeCtaShown, trackProductTelemetryEvent } from '../../../shared/product-telemetry';
import { Pane, PaneHeader, PaneSection } from './pane-chrome';
import type { CategoryPaneProps } from '../types';

const INVALID_REASON_TEXT: Record<LicenseInvalidReason, MessageKey> = {
  malformed: 'workbench.settings.licensePane.invalid.malformed',
  'schema-mismatch': 'workbench.settings.licensePane.invalid.schema-mismatch',
  'unknown-kid': 'workbench.settings.licensePane.invalid.unknown-kid',
  'bad-signature': 'workbench.settings.licensePane.invalid.bad-signature',
};

function formatDay(ms: number): string {
  return new Date(ms).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
}

const PRICING_URL = 'https://openheaders.com/pricing';

/**
 * Upgrade CTA on the free-tier/grace/expired alerts — desktop only:
 * the pricing page is an external destination (the desktop-teaser
 * download CTA carve-out), and the monetization emitters are desktop-
 * scoped by law (served web is telemetry hard-off; teased hosts render
 * no license pane at all).
 */
const UpgradeCta: React.FC<{ surface: TelemetryMonetizationSurface; label: string }> = ({ surface, label }) => {
  useEffect(() => {
    noteUpgradeCtaShown(surface);
  }, [surface]);
  const open = (): void => {
    trackProductTelemetryEvent({ name: 'upgrade_cta_clicked', surface });
    const openUrl = getCapability('openExternalUrl');
    if (openUrl) void openUrl(PRICING_URL);
    else window.open(PRICING_URL, '_blank', 'noopener');
  };
  return (
    <Button size="small" onClick={open} data-testid={`license-upgrade-cta-${surface}`}>
      {label}
    </Button>
  );
};

/** One `Label: value` line on the FieldRow grid — the 180px shared key column. */
const DetailRow: React.FC<{ label: string; testId?: string; children: React.ReactNode }> = ({
  label,
  testId,
  children,
}) => {
  const { token } = theme.useToken();
  return (
    <div
      style={{ display: 'flex', alignItems: 'baseline', columnGap: 6, padding: '3px 0', fontSize: 12 }}
      data-testid={testId}
    >
      <span style={{ minWidth: 180, flex: 'none', fontSize: 13, color: token.colorText }}>{`${label}:`}</span>
      <span style={{ color: token.colorText }}>{children}</span>
    </div>
  );
};

/**
 * The seats this host admits, the seats in use, and the paid seats
 * that would cover the people past them — in every license state, so a
 * host with no key reads its free seats too. The limit is the seat
 * gate's own reading of the snapshot; the count is the gate's own, sent
 * by the host. `seatsInUse` null = the host did not answer.
 */
const SeatsSection: React.FC<{ snapshot: LicenseSnapshot; seatsInUse: number | null }> = ({ snapshot, seatsInUse }) => {
  const { token } = theme.useToken();
  const t = useT();
  const limit = seatLimitFromLicenseSnapshot(snapshot);
  const paidSeatsCount = limit > FREE_SEAT_LIMIT;

  let stroke: string | undefined;
  let needed = '';
  if (seatsInUse !== null) {
    if (seatsInUse > limit) {
      stroke = token.colorError;
      needed = t('workbench.settings.licensePane.needed.cover', { needed: seatsInUse - limit, count: seatsInUse });
    } else if (seatsInUse === limit) {
      stroke = token.colorWarning;
      needed = t(
        paidSeatsCount ? 'workbench.settings.licensePane.needed.eachMore' : 'workbench.settings.licensePane.needed.each',
      );
    } else {
      needed = t('workbench.settings.licensePane.needed.none', { count: limit - seatsInUse });
    }
  }

  return (
    <PaneSection title={t('workbench.settings.licensePane.seatsSection')}>
      <DetailRow label={t('workbench.settings.licensePane.detail.admits')} testId="license-seats-admits">
        {t(
          paidSeatsCount
            ? 'workbench.settings.licensePane.admits.withPaid'
            : 'workbench.settings.licensePane.admits.freeOnly',
          { count: limit, free: FREE_SEAT_LIMIT },
        )}
      </DetailRow>
      {seatsInUse !== null && (
        <>
          <DetailRow label={t('workbench.settings.licensePane.detail.inUse')} testId="license-seats-in-use">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
              {/* `normal` at every percent: antd would otherwise paint a full bar as a success. */}
              <Progress
                percent={Math.min(100, Math.floor((seatsInUse / limit) * 100))}
                status="normal"
                size="small"
                showInfo={false}
                strokeColor={stroke}
                style={{ width: 240, margin: 0 }}
              />
              <span>{t('workbench.settings.licensePane.inUse.count', { used: seatsInUse, limit })}</span>
            </span>
          </DetailRow>
          <DetailRow label={t('workbench.settings.licensePane.detail.paidSeatsNeeded')} testId="license-seats-needed">
            {needed}
          </DetailRow>
        </>
      )}
    </PaneSection>
  );
};

const LicensePane: React.FC<CategoryPaneProps> = ({ category }) => {
  const { token } = theme.useToken();
  const t = useT();
  const { message } = AntApp.useApp();
  const [snapshot, setSnapshot] = useState<LicenseSnapshot | null>(null);
  const [seatsInUse, setSeatsInUse] = useState<number | null>(null);
  const [draft, setDraft] = useState('');
  const [installing, setInstalling] = useState(false);
  const [installError, setInstallError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    void hostBridge
      .call('oh.daemon.license.status')
      .then((resp) => {
        if (!mounted) return;
        setSnapshot(resp.snapshot);
        setSeatsInUse(resp.seatsInUse);
      })
      .catch(() => {
        if (mounted) setSnapshot({ status: 'unlicensed' });
      });
    const unsubscribe = hostBridge.subscribe('licenseUpdated', (next) => setSnapshot(next));
    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  const install = async (text: string): Promise<void> => {
    setInstalling(true);
    setInstallError(null);
    try {
      const result = await hostBridge.call('oh.daemon.license.install', { text });
      if (result.ok) {
        setSnapshot(result.snapshot);
        setDraft('');
        message.success(t('workbench.settings.licensePane.installed'));
      } else {
        setInstallError(result.error);
      }
    } catch (err) {
      setInstallError((err as Error).message);
    } finally {
      setInstalling(false);
    }
  };

  const remove = async (): Promise<void> => {
    try {
      const result = await hostBridge.call('oh.daemon.license.remove');
      setSnapshot(result.snapshot);
      message.success(t('workbench.settings.licensePane.removed'));
    } catch (err) {
      message.error(t('workbench.settings.licensePane.removeFailed', { message: (err as Error).message }));
    }
  };

  const licensed = snapshot !== null && snapshot.status !== 'unlicensed' && snapshot.status !== 'invalid';
  const upgradeCtaHost = getCurrentHost() === 'desktop';

  return (
    <Pane>
      <PaneHeader category={category} />

      {snapshot === null ? null : (
        <>
          {snapshot.status === 'unlicensed' && (
            <Alert
              type="info"
              showIcon
              title={<span style={{ fontSize: 12 }}>{t('workbench.settings.licensePane.freeTier.title')}</span>}
              description={
                <span style={{ fontSize: 12 }}>
                  {t('workbench.settings.licensePane.freeTier.body', { limit: FREE_SEAT_LIMIT })}
                </span>
              }
              action={
                upgradeCtaHost ? (
                  <UpgradeCta surface="license-pane" label={t('workbench.settings.licensePane.getLicenseCta')} />
                ) : undefined
              }
              style={{ marginBottom: 12 }}
            />
          )}

          {snapshot.status === 'invalid' && (
            <Alert
              type="error"
              showIcon
              title={<span style={{ fontSize: 12 }}>{t('workbench.settings.licensePane.invalidAlert.title')}</span>}
              description={
                <span style={{ fontSize: 12 }}>
                  {t(INVALID_REASON_TEXT[snapshot.reason])}{' '}
                  {t('workbench.settings.licensePane.invalidAlert.body', { limit: FREE_SEAT_LIMIT })}
                </span>
              }
              style={{ marginBottom: 12 }}
            />
          )}

          {snapshot.status === 'grace' && (
            <Alert
              type="warning"
              showIcon
              title={<span style={{ fontSize: 12 }}>{t('workbench.settings.licensePane.grace.title')}</span>}
              description={
                <span style={{ fontSize: 12 }}>
                  {t('workbench.settings.licensePane.grace.body', {
                    expiredOn: formatDay(snapshot.validUntil),
                    graceEndsOn: formatDay(snapshot.graceEndsAt),
                    limit: FREE_SEAT_LIMIT,
                  })}
                </span>
              }
              action={
                upgradeCtaHost ? (
                  <UpgradeCta surface="grace-banner" label={t('workbench.settings.licensePane.renewLicenseCta')} />
                ) : undefined
              }
              style={{ marginBottom: 12 }}
            />
          )}

          {snapshot.status === 'expired' && (
            <Alert
              type="error"
              showIcon
              title={<span style={{ fontSize: 12 }}>{t('workbench.settings.licensePane.expired.title')}</span>}
              description={
                <span style={{ fontSize: 12 }}>
                  {t('workbench.settings.licensePane.expired.body', { limit: FREE_SEAT_LIMIT })}
                </span>
              }
              action={
                upgradeCtaHost ? (
                  <UpgradeCta surface="grace-banner" label={t('workbench.settings.licensePane.renewLicenseCta')} />
                ) : undefined
              }
              style={{ marginBottom: 12 }}
            />
          )}

          <SeatsSection snapshot={snapshot} seatsInUse={seatsInUse} />

          {licensed && (
            <PaneSection title={t('workbench.settings.licensePane.detailsSection')}>
              <DetailRow label={t('workbench.settings.licensePane.detail.licensedTo')}>
                {snapshot.licensee.name}
                {snapshot.licensee.org ? ` — ${snapshot.licensee.org}` : ''}
              </DetailRow>
              {snapshot.licensee.email && (
                <DetailRow label={t('workbench.settings.licensePane.detail.contact')}>
                  {snapshot.licensee.email}
                </DetailRow>
              )}
              <DetailRow label={t('workbench.settings.licensePane.detail.paidSeats')} testId="license-paid-seats">
                {snapshot.status === 'expired'
                  ? t('workbench.settings.licensePane.paidSeats.ended', { seats: snapshot.seats })
                  : snapshot.seats}
              </DetailRow>
              <DetailRow label={t('workbench.settings.licensePane.detail.validUntil')}>
                {formatDay(snapshot.validUntil)}
                {snapshot.status === 'licensed' && (
                  <Tag color="green" style={{ marginLeft: 8, fontSize: 11 }}>
                    {t('workbench.settings.licensePane.tag.active')}
                  </Tag>
                )}
                {snapshot.offline && (
                  <Tag style={{ marginLeft: 8, fontSize: 11 }}>{t('workbench.settings.licensePane.tag.offline')}</Tag>
                )}
              </DetailRow>
              <DetailRow label={t('workbench.settings.licensePane.detail.licenseId')}>
                <span style={{ fontFamily: token.fontFamilyCode, fontSize: 11.5 }}>{snapshot.licenseId}</span>
              </DetailRow>
              <div style={{ padding: '8px 0 4px' }}>
                <Popconfirm
                  title={t('workbench.settings.licensePane.removeConfirm.title')}
                  description={t('workbench.settings.licensePane.removeConfirm.body', { limit: FREE_SEAT_LIMIT })}
                  okText={t('workbench.settings.licensePane.removeConfirm.ok')}
                  okButtonProps={{ danger: true }}
                  onConfirm={() => void remove()}
                >
                  <Button danger size="small">
                    {t('workbench.settings.licensePane.removeButton')}
                  </Button>
                </Popconfirm>
              </div>
            </PaneSection>
          )}

          <PaneSection
            title={
              licensed
                ? t('workbench.settings.licensePane.replaceTitle')
                : t('workbench.settings.licensePane.installTitle')
            }
          >
            <Input.TextArea
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                setInstallError(null);
              }}
              placeholder={t('workbench.settings.licensePane.pastePlaceholder')}
              autoSize={{ minRows: 3, maxRows: 6 }}
              style={{ fontFamily: token.fontFamilyCode, fontSize: 11.5 }}
            />
            {installError && (
              <div style={{ marginTop: 6, fontSize: 12, color: token.colorError }}>{installError}</div>
            )}
            <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
              <Button
                type="primary"
                size="small"
                loading={installing}
                disabled={draft.trim() === ''}
                onClick={() => void install(draft)}
              >
                {t('workbench.settings.licensePane.installButton')}
              </Button>
              <Upload
                accept=".key,.txt,text/plain"
                showUploadList={false}
                beforeUpload={(file) => {
                  void file.text().then((text) => {
                    setDraft(text.trim());
                    setInstallError(null);
                  });
                  return false;
                }}
              >
                <Button size="small">{t('workbench.settings.licensePane.loadFromFile')}</Button>
              </Upload>
            </div>
          </PaneSection>
        </>
      )}
    </Pane>
  );
};

/** The License category's pane: the page where the host has a server-admin plane, the desktop teaser where it has none. */
const LicenseCategoryPane: React.FC<CategoryPaneProps> = (props) =>
  hasCapability('serverAdmin') ? (
    <LicensePane {...props} />
  ) : (
    <DesktopTeaser feature="license" icon={props.category.icon} />
  );

export default LicenseCategoryPane;
