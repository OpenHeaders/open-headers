/**
 * DesktopTeaserActions — the call to action of a desktop-only feature
 * on a host that can't run it, laid out by whoever renders it.
 *
 * The action is state-aware: with the companion desktop app CONNECTED
 * on this machine (live wire truth, same derivation as the status
 * popover's Desktop-app row) and the `companionReveal` capability
 * present, the primary action hands off — front the desktop app and
 * reveal this feature there. With the app INSTALLED but not connected
 * (the `desktopLaunch` capability present and the NM host answering the
 * presence probe), the primary action launches it — the service
 * worker's watch sentinel attaches as it comes up and the action
 * re-derives to the reveal on its own. Otherwise it resolves the latest
 * installer for this platform from the update feed's versions manifest
 * (see `update-feed.ts`) and opens it outside the current surface via
 * the `openExternalUrl` capability; hosts without it (the web app) fall
 * back to a plain new tab. When the feed is unreachable, the action and
 * the "other platforms" link both route to the website's install
 * section instead.
 */

import { DownloadOutlined, SelectOutlined } from '@ant-design/icons';
import { getCapability } from '@openheaders/core/capabilities';
import { Button } from 'antd';
import type React from 'react';
import { useEffect, useState } from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useUiTheme } from '@openheaders/ui/context/ui-theme';
import { desktopAppRecord, useBackends } from '../backend';
import { getCurrentHost } from '../host-vocabulary';
import { useBackendSyncStatus } from '../hooks/useBackendSyncStatus';
import { noteFeatureUsed } from '../product-telemetry';
import type { DesktopFeature } from './features';
import { DESKTOP_DOWNLOAD_URL, type DesktopInstaller, fetchLatestDesktopInstaller } from './update-feed';

function openExternal(url: string): void {
  const openUrl = getCapability('openExternalUrl');
  if (openUrl) void openUrl(url);
  else window.open(url, '_blank', 'noopener');
}

/** Download intent — the extension→desktop funnel signal (plan §3, S16). */
function openDownload(url: string): void {
  noteFeatureUsed('desktop-download');
  openExternal(url);
}

const DesktopTeaserActions: React.FC<{ feature: DesktopFeature }> = ({ feature }) => {
  const { saveAccent } = useUiTheme();
  const t = useT();
  const [installer, setInstaller] = useState<DesktopInstaller | null>(null);
  const [revealing, setRevealing] = useState(false);
  const [launchable, setLaunchable] = useState(false);
  const [launching, setLaunching] = useState(false);

  // Live wire truth — the desktop app's record (the place rule) with its
  // sync slot green IS "the desktop app is running and connected here".
  // No presence probe: anything short of connected keeps download.
  const backends = useBackends();
  const { snapshot: syncSlots } = useBackendSyncStatus();
  const desktopApp = desktopAppRecord(getCurrentHost(), backends);
  const companionReveal = getCapability('companionReveal');
  const companionConnected =
    companionReveal !== undefined &&
    desktopApp !== undefined &&
    desktopApp.enabled &&
    syncSlots[desktopApp.id]?.state === 'green';

  useEffect(() => {
    if (companionConnected) return;
    let alive = true;
    void fetchLatestDesktopInstaller().then((resolved) => {
      if (alive) setInstaller(resolved);
    });
    return () => {
      alive = false;
    };
  }, [companionConnected]);

  // Installed-but-not-connected: the launch gesture needs the NM plane
  // (`desktopLaunch`) AND OS truth that the app is actually installed
  // AND anchored — a dev-layout host runs but refuses every launch, so
  // an unanchored verdict keeps the honest download action instead of a
  // button guaranteed to demote on click.
  const desktopLaunch = getCapability('desktopLaunch');
  const launchAvailable = desktopLaunch !== undefined;
  useEffect(() => {
    if (companionConnected || !launchAvailable) return;
    const probe = getCapability('nmHostPresence');
    if (!probe) return;
    let alive = true;
    void probe().then((verdict) => {
      if (alive) setLaunchable(verdict.present && verdict.anchored);
    });
    return () => {
      alive = false;
    };
  }, [companionConnected, launchAvailable]);

  const reveal = async (): Promise<void> => {
    if (!companionReveal) return;
    setRevealing(true);
    // The verdict itself needs no handling here: success is visible
    // (the desktop app fronts), and a dropped wire re-derives this
    // action back to the download on the next status emission.
    await companionReveal(feature);
    setRevealing(false);
  };

  const launch = async (): Promise<void> => {
    if (!desktopLaunch) return;
    setLaunching(true);
    const { ok } = await desktopLaunch();
    setLaunching(false);
    // A refused launch (moved install, unanchored host) falls back to
    // the honest download action; success needs nothing — the
    // connection landing re-derives this action to the reveal state.
    if (!ok) setLaunchable(false);
  };

  if (companionConnected) {
    return (
      <Button
        type="primary"
        icon={<SelectOutlined />}
        loading={revealing}
        onClick={() => void reveal()}
        data-testid="desktop-teaser-open-app"
      >
        {t('shared.desktopTeaser.openApp')}
      </Button>
    );
  }
  if (launchAvailable && launchable) {
    return (
      <Button
        type="primary"
        icon={<SelectOutlined />}
        loading={launching}
        onClick={() => void launch()}
        data-testid="desktop-teaser-launch"
      >
        {t('shared.desktopTeaser.launchApp')}
      </Button>
    );
  }
  return (
    <>
      <Button
        type="primary"
        icon={<DownloadOutlined />}
        onClick={() => openDownload(installer?.url ?? DESKTOP_DOWNLOAD_URL)}
        data-testid="desktop-teaser-cta"
        // The variant's save accent (the editor shell's Save), with
        // the label eased off pure white — full-brightness text on
        // this fill glares on dark themes.
        style={{ background: saveAccent, borderColor: saveAccent, color: 'rgba(255,255,255,0.85)' }}
      >
        {t('shared.desktopTeaser.cta')}
      </Button>
      <Button
        type="link"
        size="small"
        onClick={() => openDownload(DESKTOP_DOWNLOAD_URL)}
        style={{ fontSize: 12, padding: 0, height: 'auto' }}
      >
        {t('shared.desktopTeaser.otherPlatforms')}
      </Button>
    </>
  );
};

export default DesktopTeaserActions;
