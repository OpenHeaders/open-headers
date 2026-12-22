/**
 * `(i)` info-popover content for the toolbar's debug controls — the cache
 * toggle, the throttle dropdown, and the system overrides. Built as
 * functions (not static data) so
 * the copy can switch on the inspected tab's mode and so the call-to-action
 * — "Enable Debug mode", or "Resume" on a paused tab — can carry a live
 * handler. Where the action is "Enable Debug mode" the card also shows, under
 * its paragraph, the banner the browser brings with it — so that press is
 * made knowing it. Section item labels are
 * wire/CDP vocabulary (`Cache-Control: no-cache`, `Network.setCacheDisabled`,
 * preset tier names) and stay raw.
 */

import type { Translate } from '@openheaders/ui/context/LocaleContext';
import { DebuggingBarNote } from '@openheaders/ui/shared/debug-mode';
import type { InfoPopoverContent } from '@openheaders/ui/shared/info-popover';
import type React from 'react';

interface DebugInfoParams {
  /** The inspected tab is CDP-controlled (Debug mode active on it). */
  cdpOwned: boolean;
  /** When set, render an "Enable Debug mode" action that runs this. */
  onEnableDebug?: () => void;
  /** When set (Debug mode is paused on the tab), render a "Resume" action that runs this. */
  onResume?: () => void;
}

/** The one way to Debug mode on this tab from where it stands: resume a pause, or switch it on. */
export function debugModeAction(
  t: Translate,
  { onEnableDebug, onResume }: Pick<DebugInfoParams, 'onEnableDebug' | 'onResume'>,
): InfoPopoverContent['actions'] {
  if (onResume) return [{ label: t('shared.chrome.debug.resume'), onClick: onResume, primary: true }];
  return onEnableDebug ? [{ label: t('panel.debug.enableDebugMode'), onClick: onEnableDebug, primary: true }] : undefined;
}

/** The card's paragraph — and, where its action turns Debug mode on, the browser's banner under it. */
function paragraph(text: string, { cdpOwned, onEnableDebug, onResume }: DebugInfoParams): React.ReactNode {
  if (cdpOwned || onResume || !onEnableDebug) return text;
  return (
    <>
      {text}
      <DebuggingBarNote />
    </>
  );
}

export function buildCacheInfo(
  t: Translate,
  { cdpOwned, onEnableDebug, onResume }: DebugInfoParams,
): InfoPopoverContent {
  return {
    title: t('panel.cache.label'),
    summary: t('panel.info.cache.summary'),
    description: paragraph(cdpOwned ? t('panel.info.cache.debugDesc') : t('panel.info.cache.standardDesc'), {
      cdpOwned,
      onEnableDebug,
      onResume,
    }),
    sections: [
      {
        heading: t('panel.info.cache.standardHeading'),
        items: [
          {
            label: 'Cache-Control: no-cache',
            desc: t('panel.info.cache.revalidateDesc'),
          },
        ],
      },
      {
        heading: t('panel.info.cache.debugHeading'),
        items: [
          {
            label: 'Network.setCacheDisabled',
            desc: t('panel.info.cache.cdpDesc'),
          },
        ],
      },
    ],
    actions: cdpOwned ? undefined : debugModeAction(t, { onEnableDebug, onResume }),
  };
}

export function buildOverridesInfo(
  t: Translate,
  { cdpOwned, onEnableDebug, onResume }: DebugInfoParams,
): InfoPopoverContent {
  return {
    title: t('panel.info.overrides.title'),
    summary: t('panel.info.overrides.summary'),
    description: paragraph(cdpOwned ? t('panel.info.overrides.debugDesc') : t('panel.info.overrides.standardDesc'), {
      cdpOwned,
      onEnableDebug,
      onResume,
    }),
    sections: [
      {
        heading: t('panel.info.overrides.wireHeading'),
        items: [
          {
            label: 'Network.setUserAgentOverride',
            desc: t('panel.info.overrides.uaDesc'),
          },
        ],
      },
      {
        heading: t('panel.info.overrides.pageHeading'),
        items: [
          { label: 'Emulation.setLocaleOverride', desc: t('panel.info.overrides.localeDesc') },
          { label: 'Emulation.setTimezoneOverride', desc: t('panel.info.overrides.timezoneDesc') },
          { label: 'Emulation.setEmulatedMedia', desc: t('panel.info.overrides.mediaDesc') },
        ],
      },
    ],
    actions: cdpOwned ? undefined : debugModeAction(t, { onEnableDebug, onResume }),
  };
}

export function buildThrottleInfo(
  t: Translate,
  { cdpOwned, onEnableDebug, onResume }: DebugInfoParams,
): InfoPopoverContent {
  return {
    title: t('panel.info.throttle.title'),
    summary: t('panel.info.throttle.summary'),
    description: paragraph(cdpOwned ? t('panel.info.throttle.debugDesc') : t('panel.info.throttle.standardDesc'), {
      cdpOwned,
      onEnableDebug,
      onResume,
    }),
    sections: [
      {
        heading: t('panel.info.throttle.presetsHeading'),
        items: [
          { label: 'Fast 4G', desc: t('panel.info.throttle.fast4gDesc') },
          { label: 'Slow 4G', desc: t('panel.info.throttle.slow4gDesc') },
          { label: '3G', desc: t('panel.info.throttle.3gDesc') },
          { label: 'Offline', desc: t('panel.info.throttle.offlineDesc') },
        ],
      },
      {
        heading: t('panel.info.throttle.wiredHeading'),
        items: [
          { label: 'Fiber', desc: t('panel.info.throttle.fiberDesc') },
          { label: 'Cable', desc: t('panel.info.throttle.cableDesc') },
          { label: 'DSL', desc: t('panel.info.throttle.dslDesc') },
        ],
      },
      {
        heading: t('panel.info.throttle.mobileHeading'),
        items: [
          { label: 'Fast 5G', desc: t('panel.info.throttle.fast5gDesc') },
          { label: 'Slow 5G', desc: t('panel.info.throttle.slow5gDesc') },
          { label: 'Fast 2G', desc: t('panel.info.throttle.fast2gDesc') },
          { label: 'Slow 2G', desc: t('panel.info.throttle.slow2gDesc') },
        ],
      },
    ],
    actions: cdpOwned ? undefined : debugModeAction(t, { onEnableDebug, onResume }),
  };
}
