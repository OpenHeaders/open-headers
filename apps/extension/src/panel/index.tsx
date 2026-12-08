import '@/host/install-host-storage';
import '@/host/install-host-bridge';
import '@/host/install-error-report-sink';
import '@/host/install-host-logger';
import '@/host/install-build-info';
import '@/host/install-awareness-host';
import '@/host/install-navigation-host';
import '@/host/install-source-map-fetcher';
import '@/host/install-cookie-jar-fetcher';
import '@/host/install-storage-inspector';
import '@/host/install-assets-host';
import '@/host/install-parity-bridge';
import '@/host/install-capabilities';
import ErrorBoundary from '@openheaders/ui/components/ErrorBoundary';
import { eagerInitRendererMirrors, LocaleProvider, ThemeProvider } from '@openheaders/ui/context';
import App from '@openheaders/ui/panel/App';
import { installErrorFunnel } from '@openheaders/ui/shared/error-funnel';
import { SurfaceProvider } from '@openheaders/ui/shared/surface';
import { SettingsProvider } from '@openheaders/ui/workbench/settings';
import { App as AntApp } from 'antd';
import { useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { insideDevtools, inspectedTabId, observeInspectedTabId } from '@/host/inspected-tab-id';
import { resolveDevPanelIdentity } from '@/host/surface-identity-resolvers';
import { startContextSentinel } from '@/panel/context-sentinel';
import { startHeldTab } from '@/panel/held-tab';
import { startHeldWindow } from '@/panel/held-window';
import '@openheaders/ui/shared/dock-layout/dock-layout.css';
import '@openheaders/ui/panel/styles/panel.css';

// Subscribe every entity mirror to `syncBroadcast` and kick off each
// snapshot RPC before React mounts — see `eager-mirror-init.ts` for
// the full architectural rationale.
eagerInitRendererMirrors();

// Orphan watch: if an extension reload/update invalidates this document's
// context, swap in a static "reopen DevTools" notice instead of leaving a
// dead frame — see `context-sentinel.ts`.
startContextSentinel();

// In the Inspect window the page keeps to the tab its hold names, moved
// there by a press on another tab — see `held-tab.ts`.
startHeldTab();

// There the page also says which tab it is on, and holds the window's own
// Follow switch — see `held-window.ts`.
startHeldWindow();

/** The panel on the tab this page inspects — in a window of its own, a tab that can change. */
function Panel() {
  const tabId = useSyncExternalStore(observeInspectedTabId, inspectedTabId);
  return <App resolveIdentity={resolveDevPanelIdentity} ownWindow={!insideDevtools()} inspectedTabId={tabId} />;
}

const container = document.getElementById('root');
// The error funnel: every render error logs with its component stack
// (the root boundary below was always here; it now reports too).
const root = createRoot(container!, installErrorFunnel({ surface: 'devtools-panel' }));

root.render(
  <ErrorBoundary>
    <SurfaceProvider mode="devpanel">
      <SettingsProvider>
        <LocaleProvider>
          <ThemeProvider>
            <AntApp>
              <Panel />
            </AntApp>
          </ThemeProvider>
        </LocaleProvider>
      </SettingsProvider>
    </SurfaceProvider>
  </ErrorBoundary>,
);
