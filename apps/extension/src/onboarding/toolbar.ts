import type { BrowserKind } from '@openheaders/core/utils';
import type { OnboardingToolbar } from '@openheaders/ui/onboarding/toolbar';

/**
 * Whose toolbar the page's first card draws: the browser the person is
 * in, where its menu has a drawing of its own, and Chrome's in every
 * other. No API tells one browser's Extensions menu from another's, so
 * the browser is read by its name.
 */
export function toolbarOf(browser: BrowserKind): OnboardingToolbar {
  return browser === 'edge' || browser === 'firefox' ? browser : 'chrome';
}
