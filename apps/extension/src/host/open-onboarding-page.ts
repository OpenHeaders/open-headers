/**
 * `onboardingPage` host impl: the page a new install opens on, opened
 * again on the person's ask. The tab is the worker's to open (`openTab`),
 * as an outside link's is: a popup closes when another tab takes the
 * focus, and the ask has already left it.
 */

import { hostBridge } from '@openheaders/core/bridge';
import { ONBOARDING_PAGE } from '@/background/modules/onboarding-open';
import { getBrowserAPI } from '@/types/browser';

export function openOnboardingPage(): void {
  hostBridge.call('openTab', { url: getBrowserAPI().runtime.getURL(ONBOARDING_PAGE) }).catch(() => undefined);
}
