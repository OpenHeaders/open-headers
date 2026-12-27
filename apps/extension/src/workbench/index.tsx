import '@/host/install-host-storage';
// The sessions and the scripts that run in this page read a token as it is stored.
import '@/host/install-oauth-stored-reads';
import '@/host/install-host-bridge';
import '@/host/install-error-report-sink';
// AFTER install-host-bridge: decorates the installed bridge with the
// page-realm WebSocket session host (executes sessions in this page
// over the platform socket) and registers `wsPageSession`.
import '@/host/install-ws-session-host';
// AFTER install-ws-session-host: decorates ITS bridge with the MQTT
// session host (MQTT-over-WebSocket in this page realm) and registers
// `mqttPageSession`.
import '@/host/install-mqtt-session-host';
// AFTER install-mqtt-session-host: decorates ITS bridge with the gRPC
// invoke host (the call executed in this page realm, its HTTP/2
// session opened by the place) and registers `delegatedGrpcDispatch`.
import '@/host/install-grpc-invoke-host';
// AFTER install-grpc-invoke-host: decorates ITS bridge with the workflow
// run host (a workflow that holds a session runs in this page) and
// registers `workflowPageRun`, `workflowSessionSteps` and `workflowRunStop`.
import '@/host/install-workflow-run-host';
import '@/host/install-host-logger';
import '@/host/install-build-info';
import '@/host/install-developer-diagnostics';
import '@/host/install-awareness-host';
import '@/host/install-navigation-host';
import '@/host/install-assets-host';
import '@/host/install-cdp-capability';
import '@/host/install-csp-exempt-capability';
import '@/host/install-whats-new-capability';
import '@/host/install-workflow-authoring';
import '@/host/install-page-identity-realm';
import '@/host/install-spec-rules';
// The script editor says what a script's room has here.
import '@/host/install-script-engine-room';
import { registerCapability } from '@openheaders/core/capabilities';
import {
  createBridgedServerSignIn,
  createBridgedWorkspaceMembers,
  createBridgedWorkspacePublicShare,
} from '@openheaders/core/identity';
import ErrorBoundary from '@openheaders/ui/components/ErrorBoundary';
import { eagerInitRendererMirrors, LocaleProvider, ThemeProvider } from '@openheaders/ui/context';
import { installErrorFunnel } from '@openheaders/ui/shared/error-funnel';
import Workbench from '@openheaders/ui/workbench/App';
import { SettingsProvider } from '@openheaders/ui/workbench/settings';
import { App as AntApp } from 'antd';
import { createRoot } from 'react-dom/client';
import { WORKER_PLACE_MARKERS } from '@/background/modules/request-executor/place-markers';
import { createBrowserWindows } from '@/host/browser-windows';
import { companionReveal } from '@/host/companion-reveal';
import { desktopLaunch } from '@/host/desktop-launch';
import { nmAutoPair } from '@/host/nm-auto-pair';
import { nmHostPresence } from '@/host/nm-presence';
import { openExternalUrl } from '@/host/open-external-url';
import { pairWithCode } from '@/host/pair-with-code';
import { resolveWorkbenchIdentity } from '@/host/surface-identity-resolvers';
import { getBrowserAPI } from '@/types/browser';
import '@openheaders/ui/shared/dock-layout/dock-layout.css';
import '@openheaders/ui/workbench/styles/rules.less';

// In-app daemon pairing for the Authentication setting (WS-A2). The
// popup / panel / sidepanel get this via `install-capabilities`, but the
// workbench curates its host installs and must skip that module's
// popup-only RPC capabilities (`announceSurfaceReady`,
// `getActiveWorkspaceId`) — so register just the pairing one here.
registerCapability('pairWithCode', pairWithCode);

// The person's own sign-in from this client (the client sign-in plan
// §14.9) — the wizard's primary, relayed to the SW that holds the
// grant. The device grant's verification link opens through
// `openExternalUrl` (the SW's tab open), which the curated entry must
// carry too.
const serverSignIn = createBridgedServerSignIn();
registerCapability('serverSignIn', () => serverSignIn);
registerCapability('openExternalUrl', openExternalUrl);

// A workspace's members and its public link, asked of the workspace's
// own server through the SW that holds its wire. Administration lives
// in this page alone, so the curated entry is the one that carries them.
const workspaceMembers = createBridgedWorkspaceMembers();
registerCapability('workspaceMembers', () => workspaceMembers);
const workspacePublicShare = createBridgedWorkspacePublicShare();
registerCapability('workspacePublicShare', () => workspacePublicShare);

// NM auto-pairing (Phase 7): the wizard's pair-without-a-code gesture,
// manifest-gated like the curated installs' other permission-shaped
// capabilities — absent on Firefox/Safari, where the wizard honestly
// offers the code instead.
if (getBrowserAPI().runtime.getManifest().permissions?.includes('nativeMessaging')) {
  registerCapability('nmAutoPair', nmAutoPair);
  registerCapability('nmHostPresence', () => nmHostPresence());
  // Explicit launch gesture for a disconnected companion — the desktop
  // teaser's "Open the desktop app" renders IN the workbench too.
  registerCapability('desktopLaunch', () => desktopLaunch());
}

// Companion reveal: the desktop teasers' "Open in the desktop app"
// renders IN the workbench (dock tool windows + settings categories),
// so the curated entry must carry the relay the standard install
// registers — without it the teaser honestly falls back to download.
registerCapability('companionReveal', companionReveal);

// The gRPC Invoke's place (`delegatedGrpcDispatch`) is registered by
// `install-grpc-invoke-host` above — the call executes in this page.

// The HTTP / GraphQL-query Send honours an explicit execution place
// (the SW's delegated leg, declared beside its executor) — the curated
// entry carries it too.
registerCapability('delegatedRequestDispatch', () => WORKER_PLACE_MARKERS.delegatedRequestDispatch);

// A mock's Start honours an explicit place too: the SW reads the mock
// and resolves its values, and the named backend runs it — the reader
// offers a place only where that backend said it runs mocks.
registerCapability('delegatedMockDispatch', () => true);

// Debug mode (opt-in CDP path) is registered by `install-cdp-capability`
// imported above — gated on the runtime exposing the debugging protocol.
// With it, the browser's windows and tabs, which Debug mode's card draws:
// the popup / panel / sidepanel get this via `install-capabilities`.
if (getBrowserAPI().debugger !== undefined) {
  const browserWindows = createBrowserWindows();
  registerCapability('browserWindows', () => browserWindows);
}

// Subscribe every entity mirror to `syncBroadcast` and kick off each
// snapshot RPC before React mounts — see `eager-mirror-init.ts` for
// the full architectural rationale.
eagerInitRendererMirrors();

const container = document.getElementById('root');
// The error funnel + the root boundary above the providers: a render
// error logs with its component stack and the page never goes bare.
const root = createRoot(container!, installErrorFunnel({ surface: 'workbench' }));

root.render(
  <ErrorBoundary>
    <SettingsProvider>
      <LocaleProvider>
        <ThemeProvider>
          <AntApp>
            <Workbench resolveIdentity={resolveWorkbenchIdentity} />
          </AntApp>
        </ThemeProvider>
      </LocaleProvider>
    </SettingsProvider>
  </ErrorBoundary>,
);
