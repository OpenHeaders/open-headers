import '@/host/install-host-storage';
import '@/host/install-host-bridge';
import '@/host/install-error-report-sink';
import '@/host/install-host-logger';
import '@/host/install-build-info';
import '@/host/install-navigation-host';
import '@/host/install-assets-host';
import '@/host/install-capabilities';
import { hostStorage, UI } from '@openheaders/core/storage';
import ErrorBoundary from '@openheaders/ui/components/ErrorBoundary';
import { eagerInitRendererMirrors, LocaleProvider, ThemeProvider, useT } from '@openheaders/ui/context';
import Onboarding from '@openheaders/ui/onboarding/Onboarding';
import { SettingsProvider } from '@openheaders/ui/workbench/settings';
import type React from 'react';
import { useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { useOnboardingOffers } from './use-onboarding-offers';
import { useToolbarPin } from './use-toolbar-pin';
import '@openheaders/ui/onboarding/onboarding.css';

eagerInitRendererMirrors();

/**
 * The page, with what only the host can tell it: its tab's title, whether
 * the button is pinned, and what the person may make.
 */
const OnboardingPage: React.FC = () => {
  const t = useT();
  const pinned = useToolbarPin();
  const offers = useOnboardingOffers();
  const title = t('onboarding.title');
  useEffect(() => {
    document.title = title;
  }, [title]);
  // Whoever has met this page has had the popup's own first-open tour.
  useEffect(() => {
    void hostStorage.set(UI.onboardingCompleted, true);
  }, []);
  return <Onboarding pinned={pinned} offers={offers} />;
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
