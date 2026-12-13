import '@/host/install-host-storage';
import '@/host/install-host-bridge';
import '@/host/install-error-report-sink';
import '@/host/install-host-logger';
import '@/host/install-build-info';
import '@/host/install-navigation-host';
import '@/host/install-assets-host';
import '@/host/install-capabilities';
import { hasCapability } from '@openheaders/core/capabilities';
import { detectBrowser, readHostProbe } from '@openheaders/core/utils';
import ErrorBoundary from '@openheaders/ui/components/ErrorBoundary';
import { eagerInitRendererMirrors, LocaleProvider, ThemeProvider, useT } from '@openheaders/ui/context';
import Onboarding, { type OnboardingOffers } from '@openheaders/ui/onboarding/Onboarding';
import type { OnboardingToolbar } from '@openheaders/ui/onboarding/toolbar';
import { SettingsProvider } from '@openheaders/ui/workbench/settings';
import type React from 'react';
import { useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { firstCardOf } from './first-card';
import { useOnboardingOffers } from './use-onboarding-offers';
import { useSiteAccess } from './use-site-access';
import { useToolbarPin } from './use-toolbar-pin';
import '@openheaders/ui/onboarding/onboarding.css';

eagerInitRendererMirrors();

const firstCard = firstCardOf(detectBrowser(readHostProbe(navigator)));
const inspectsInWindow = hasCapability('inspectorWindow');

/** The page whose first card is the pin, told whether the toolbar holds the button. */
const PinFirst: React.FC<{ toolbar: OnboardingToolbar; offers: OnboardingOffers }> = ({ toolbar, offers }) => {
  const pinned = useToolbarPin();
  return <Onboarding pinned={pinned} toolbar={toolbar} offers={offers} inspectsInWindow={inspectsInWindow} />;
};

/** The page whose first card is the allowing, told whether every website is allowed. */
const AllowFirst: React.FC<{ offers: OnboardingOffers }> = ({ offers }) => {
  const allowed = useSiteAccess();
  return <Onboarding allowed={allowed} offers={offers} inspectsInWindow={inspectsInWindow} />;
};

/**
 * The page, with what only the host can tell it: its tab's title, what
 * its first card is about in this browser and how that stands, whether
 * the panel has a window of its own here, and what the person may make.
 */
const OnboardingPage: React.FC = () => {
  const t = useT();
  const offers = useOnboardingOffers();
  const title = t('onboarding.title');
  useEffect(() => {
    document.title = title;
  }, [title]);
  return firstCard.step === 'allow' ? (
    <AllowFirst offers={offers} />
  ) : (
    <PinFirst toolbar={firstCard.toolbar} offers={offers} />
  );
};

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <SettingsProvider>
      <LocaleProvider>
        <ThemeProvider>
          <OnboardingPage />
        </ThemeProvider>
      </LocaleProvider>
    </SettingsProvider>
  </ErrorBoundary>,
);
