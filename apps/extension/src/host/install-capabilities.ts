/**
 * Extension surfaces' capability registrations. Listed once here;
 * each surface entry (`popup/`, `panel/`, `sidepanel/`) imports this
 * module before mounting.
 *
 * Shared `@openheaders/ui` code reads through
 * `@openheaders/core/capabilities` and never names the host. Anything
 * the extension surfaces don't support (e.g. desktop's
 * `createAdditionalWindow`) is simply absent from this file, and shared
 * code branches off `hasCapability`.
 *
 * `getActiveWorkspaceId` reuses the long-standing `popupOpen` RPC the
 * SW already implements — the response carries the active workspace
 * id alongside the popup-specific fields, and the capability projects
 * just the id so consumers don't depend on popup vocabulary.
 */

import { hostBridge } from '@openheaders/core/bridge';
import { registerCapability } from '@openheaders/core/capabilities';
import { createBridgedServerSignIn } from '@openheaders/core/identity';
import './install-cdp-capability';
import './install-csp-exempt-capability';
import './install-page-identity-realm';
import './install-whats-new-capability';
import './install-workflow-authoring';
import { WORKER_PLACE_MARKERS } from '@/background/modules/request-executor/place-markers';
import { hasSidePanelSurface } from '@/background/view-mode/select-adapter';
import { getBrowserAPI } from '@/types/browser';
import { createBrowserWindows } from './browser-windows';
import { companionReveal } from './companion-reveal';
import { desktopLaunch } from './desktop-launch';
import { inspectedTabId } from './inspected-tab-id';
import { nmAutoPair } from './nm-auto-pair';
import { nmHostPresence } from './nm-presence';
import { openExternalUrl } from './open-external-url';
import { openOnboardingPage } from './open-onboarding-page';
import { pairWithCode } from './pair-with-code';

registerCapability('getActiveWorkspaceId', () =>
  hostBridge.call('popupOpen').then((resp) => ({
    activeWorkspaceId: resp.activeWorkspaceId ?? null,
  })),
);

// The panel in a window of its own, held on a tab by the background. Only
// where the runtime exposes the debugging protocol (Chromium-family): the
// window is the way to a tab's response bodies and console without
// DevTools, and both come from that protocol. Elsewhere the capability
// stays absent and shared UI keeps showing the way to the panel inside the
// browser's own developer tools.
//
// With it, the browser's windows and tabs, for the cards that draw them: a
// page here reads them itself, and only while such a card is open.
if (getBrowserAPI().debugger !== undefined) {
  registerCapability('inspectorWindow', (tabId) => hostBridge.call('openInspectorWindow', { tabId }));
  const browserWindows = createBrowserWindows();
  registerCapability('browserWindows', () => browserWindows);
}

// A listed request made again by the page that made it. The background runs
// it in the document the row names, and only these browsers name a row's
// document; elsewhere the capability stays absent and no "Send again" is
// drawn. The tab is the one this page inspects.
if (getBrowserAPI().debugger !== undefined) {
  registerCapability('sendRequestAgain', async (requestId, confirmed) => {
    const tabId = inspectedTabId();
    if (tabId === null) return { ok: false, reason: 'unavailable' };
    return hostBridge.call('sendRequestAgain', { tabId, requestId, confirmed });
  });
  // The body such a request was sent with, where its record left it with the debugger that
  // watched it: read from that debugger for the page that shows it.
  registerCapability('readSentBody', async (requestId) => {
    const tabId = inspectedTabId();
    if (tabId === null) return { ok: false, reason: 'unavailable' };
    return hostBridge.call('readSentBody', { tabId, requestId });
  });
  // Such a request changed by hand: read as it would be sent again, and sent once by the same page.
  registerCapability('readRequestToEdit', async (requestId) => {
    const tabId = inspectedTabId();
    if (tabId === null) return { ok: false, reason: 'unavailable' };
    return hostBridge.call('readRequestToEdit', { tabId, requestId });
  });
  registerCapability('sendEditedRequest', async (requestId, request, confirmed) => {
    const tabId = inspectedTabId();
    if (tabId === null) return { ok: false, reason: 'unavailable' };
    return hostBridge.call('sendEditedRequest', { tabId, requestId, request, confirmed });
  });
  // A message written by hand for a listed socket of that tab: the background's debugger reaches the
  // page's own socket, so only these browsers pass one on.
  registerCapability('sendStreamMessage', async (requestId, message, confirmed) => {
    const tabId = inspectedTabId();
    if (tabId === null) return { ok: false, reason: 'unavailable' };
    return hostBridge.call('sendStreamMessage', { tabId, requestId, message, confirmed });
  });
}

// Kicks the SW into rebroadcasting current state to the just-mounted
// surface. Reuses the SW's existing `popupOpen` handler (also called by
// `getActiveWorkspaceId` above — the SW response carries both pieces).
registerCapability('announceSurfaceReady', () => hostBridge.call('popupOpen').then(() => undefined));

// Nudges the SW to revalidate tracked requests + rebuild DNR after a
// rule mutation. Sync already propagated the data; this is the
// extension-only secondary signal for the out-of-band DNR engine.
registerCapability('notifyRulesChanged', () => hostBridge.call('rulesUpdated').then(() => undefined));

// External links route through the SW's existing `openTab` handler so
// the new tab inherits the user's session / cookies / extension trust
// (shared impl — the workbench's curated entry registers it too).
registerCapability('openExternalUrl', openExternalUrl);

// The page a new install opens on, reopened from the popup's key and the
// panel's gear menu.
registerCapability('onboardingPage', openOnboardingPage);

// Debug mode (opt-in CDP path) is registered by `install-cdp-capability`
// imported above — gated on the runtime exposing the debugging protocol.

// Site-data clearing (the Storage tool window's "Clear everything").
// The clear runs in each store's own frame and no longer rides the
// browsing-data API; the gate still reads the manifest permission that
// has always marked the browsers the gesture is offered on, so no
// browser gains it unrun (absent on Safari).
if (getBrowserAPI().runtime.getManifest().permissions?.includes('browsingData')) {
  registerCapability('originDataClearing', () => true);
}

// Popup ⇄ side panel switching — absent on Safari, which has no side
// panel, so shared UI hides the switch there.
if (hasSidePanelSurface()) {
  registerCapability('surfaceSwitch', () => true);
}

// Companion reveal: relay to the connected desktop app through the SW
// (shared impl — the workbench's curated entry registers it too).
registerCapability('companionReveal', companionReveal);

// The HTTP / GraphQL-query Send honours an explicit execution place —
// the SW's executor delegates the round-trip to the named backend
// (the Execution Place plan, Phase C); the reader offers the legs. The
// fact is the worker's, declared beside its executor.
registerCapability('delegatedRequestDispatch', () => WORKER_PLACE_MARKERS.delegatedRequestDispatch);

// In-app daemon pairing (WS-A2): exchange a typed 6-digit code for an
// auth token over a direct localhost/LAN HTTP fetch. Unlike the caps
// above it doesn't relay through the SW — a one-shot pairing fetch needs
// none of the SW's privileged powers, and the caller writes the token to
// `backend.authToken`, which the SW reacts to and connects.
registerCapability('pairWithCode', pairWithCode);

// A person's own sign-in from this client (the client sign-in plan
// §14.9): the wizard's primary — relayed to the SW, which holds the
// grant (the identity API's window outlives a popup that closes when
// the window takes focus) and answers the wizard's polls.
const serverSignIn = createBridgedServerSignIn();
registerCapability('serverSignIn', () => serverSignIn);

// NM auto-pairing (Phase 7): the wizard's pair-without-a-code gesture.
// Gated on the MANIFEST permission like `originDataClearing` — absent
// on Safari, where the wizard honestly offers the code instead.
if (getBrowserAPI().runtime.getManifest().permissions?.includes('nativeMessaging')) {
  registerCapability('nmAutoPair', nmAutoPair);
  registerCapability('nmHostPresence', () => nmHostPresence());
  // Explicit launch gesture for a disconnected companion — the NM
  // host opens the desktop app it shipped inside (launch verb).
  registerCapability('desktopLaunch', () => desktopLaunch());
}
