import type { OnboardingOffers } from '@openheaders/ui/onboarding/Onboarding';
import { popupOffersOf } from '@openheaders/ui/popup/offers/popup-offers';
import { useActiveWorkspaceId } from '@openheaders/ui/shared/hooks/readers/useActiveWorkspaceId';
import { useHeldActs } from '@openheaders/ui/shared/permissions/useHeldActs';
import { useMemo } from 'react';

/**
 * What the page may offer the person to make: the popup's own answers,
 * read from what they hold on the active workspace, which every way out
 * of the page opens. Every offer until the page knows.
 */
export function useOnboardingOffers(): OnboardingOffers {
  const held = useHeldActs(useActiveWorkspaceId());
  return useMemo(() => popupOffersOf(held), [held]);
}
