import type { BrowserKind } from '@openheaders/core/utils';
import type { OnboardingToolbar } from '@openheaders/ui/onboarding/toolbar';

/** What the page's first card is about: pinning the button in a toolbar, or allowing the extension on websites. */
export type FirstCard = { step: 'pin'; toolbar: OnboardingToolbar } | { step: 'allow' };

/**
 * The first card for the browser the person is in. Safari has no pin and
 * asks before an extension may work on a site, so there the card is the
 * allowing. Elsewhere it is the pin, drawn in the browser's own toolbar
 * where its menu has a drawing, and in Chrome's in every other.
 *
 * No API tells one browser's menu from another's, nor that a browser
 * asks site by site, so the browser is read by its name.
 */
export function firstCardOf(browser: BrowserKind): FirstCard {
  if (browser === 'safari') return { step: 'allow' };
  return { step: 'pin', toolbar: browser === 'edge' || browser === 'firefox' ? browser : 'chrome' };
}
