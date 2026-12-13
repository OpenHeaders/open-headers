/**
 * The onboarding page of a new install: `onboarding.html`, opened in a
 * tab once, when a person has just added the extension themselves.
 *
 * An update opens nothing. Nor does a build loaded from a folder (a
 * developer's, and every driven spec's) or one an administrator's
 * policy put there: nobody chose to meet the product in that moment.
 * Where the browser cannot say how the extension arrived, the page
 * opens.
 *
 * Asked for again, the page is shown, not opened twice.
 */

import { runtime, tabs } from '@utils/browser-api';
import { logger } from '@utils/logger';
import { getBrowserAPI } from '@/types/browser';

export const ONBOARDING_PAGE = 'onboarding.html';

/** How the extension arrived, in the browser's own words; null where it has none. */
export type InstallType = chrome.management.ExtensionInfo['installType'] | null;

export function opensOnboarding(reason: chrome.runtime.InstalledDetails['reason'], installType: InstallType): boolean {
  if (reason !== 'install') return false;
  return installType !== 'development' && installType !== 'admin';
}

async function readInstallType(): Promise<InstallType> {
  try {
    const self = await getBrowserAPI().management?.getSelf?.();
    return self?.installType ?? null;
  } catch {
    return null;
  }
}

export async function openOnboardingAtInstall(details: chrome.runtime.InstalledDetails): Promise<void> {
  const installType = await readInstallType();
  if (!opensOnboarding(details.reason, installType)) return;
  logger.info('Background', 'Opening the onboarding page for a new install');
  await tabs.create({ url: runtime.getURL(ONBOARDING_PAGE) });
}

/**
 * The page on the person's ask: a tab that already shows it is brought
 * to the front with its window, and one is opened where none does. A
 * browser that will not list its own pages by address opens a tab.
 */
export async function showOnboardingPage(): Promise<void> {
  const api = getBrowserAPI();
  const url = api.runtime.getURL(ONBOARDING_PAGE);
  const shown = await api.tabs.query({ url }).then(
    (open) => open.find((tab) => tab.id !== undefined),
    () => undefined,
  );
  if (shown?.id === undefined) {
    await api.tabs.create({ url });
    return;
  }
  await api.tabs.update(shown.id, { active: true });
  try {
    await api.windows.update(shown.windowId, { focused: true });
  } catch {
    // The tab is in front of its window; bringing the window forward is a courtesy.
  }
}
