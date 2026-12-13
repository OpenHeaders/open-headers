/**
 * `onboardingPage` host impl: the page a new install opens on, shown
 * again on the person's ask. The worker shows it: a popup closes when
 * another tab takes the focus, and the ask has already left it; and the
 * worker is the one that knows whether a tab already holds the page.
 */

import { hostBridge } from '@openheaders/core/bridge';

export function openOnboardingPage(): void {
  hostBridge.call('openOnboardingPage').catch(() => undefined);
}
