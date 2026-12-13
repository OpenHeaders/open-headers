import '@/host/install-host-storage';
import '@/host/install-host-bridge';
import '@/host/install-error-report-sink';
import '@/host/install-host-logger';
import '@/host/install-build-info';
import '@/host/install-navigation-host';
import '@/host/install-assets-host';
import '@/host/install-capabilities';
import { detectBrowser, readHostProbe } from '@openheaders/core/utils';
import ErrorBoundary from '@openheaders/ui/components/ErrorBoundary';
import { eagerInitRendererMirrors, LocaleProvider, ThemeProvider, useT } from '@openheaders/ui/context';
import Onboarding from '@openheaders/ui/onboarding/Onboarding';
import { SettingsProvider } from '@openheaders/ui/workbench/settings';
import type React from 'react';
import { useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { toolbarOf } from './toolbar';
import { useOnboardingOffers } from './use-onboarding-offers';
import { useToolbarPin } from './use-toolbar-pin';
import '@openheaders/ui/onboarding/onboarding.css';

eagerInitRendererMirrors();

const toolbar = toolbarOf(detectBrowser(readHostProbe(navigator)));

/**
 * The page, with what only the host can tell it: its tab's title, whose
 * toolbar it is in, whether the button is pinned, and what the person
 * may make.
 */
const OnboardingPage: React.FC = () => {
  const t = useT();
  const pinned = useToolbarPin();
  const offers = useOnboardingOffers();
  const title = t('onboarding.title');
  useEffect(() => {
    document.title = title;
  }, [title]);
  return <Onboarding pinned={pinned} toolbar={toolbar} offers={offers} />;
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
