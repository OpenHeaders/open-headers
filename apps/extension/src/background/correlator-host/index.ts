/**
 * `correlator-host` — extension SW composition of the request-lifecycle
 * pipeline.
 *
 * Contents are all chrome-bound; oracle (`@openheaders/oracle/*`) stays
 * chrome-free by design. See the request-lifecycle design §6.2.
 */

export type {
  BrowserTargetAttachControllerOptions,
  BrowserTargetOwnersListener,
} from './browser-target-attach-controller';
export { BrowserTargetAttachController } from './browser-target-attach-controller';
export type { BrowserTargetFanout, BrowserTargetFanoutOptions } from './browser-target-fanout';
export { startBrowserTargetFanout } from './browser-target-fanout';
export type { BodyFetcherLeg, BrowserTargetNetwork, BrowserTargetNetworkOptions } from './browser-target-network';
export { createBodyFetchRouter, startBrowserTargetNetwork } from './browser-target-network';
export type { BrowserTargetDescriptor, BrowserTargetJsContextEvent } from './browser-target-source';
export { browserTargetSessionKey, ChromeBrowserTargetSource } from './browser-target-source';
export type { CdpActiveTab, CdpActiveTabOptions } from './cdp-active-tab';
export { createCdpActiveTab } from './cdp-active-tab';
export { createSessionCdpAnswers } from './cdp-answers-storage';
export type { CdpAnswers, CdpAsk, CdpAskInputs } from './cdp-asks';
export type {
  CdpAttachControllerOptions,
  CdpAttachFault,
  CdpAttachObservable,
  CdpAttachState,
  CdpControlReplay,
} from './cdp-attach-controller';
export { CdpAttachController } from './cdp-attach-controller';
export { compileBootstrapScripts, injectionToSource } from './cdp-bootstrap-scripts';
export type { CdpControlReplayOptions } from './cdp-control-replay';
export { createCdpControlReplay } from './cdp-control-replay';
export type { CdpFetchInterceptorOptions } from './cdp-fetch-interceptor';
export { startCdpFetchInterceptor } from './cdp-fetch-interceptor';
export { compileFetchPatterns } from './cdp-fetch-patterns';
export type { CdpSessionSender } from './cdp-session-sender';
export type { CdpTabCloseCleanupOptions } from './cdp-tab-close-cleanup';
export { installCdpTabCloseCleanup } from './cdp-tab-close-cleanup';
export type { CdpTabDocument, CdpTabDocumentOptions } from './cdp-tab-document';
export { startCdpTabDocument } from './cdp-tab-document';
export { ChromeCdpEvalPort } from './chrome-cdp-eval-port';
export { ChromeCdpRequestControlPort } from './chrome-cdp-request-control-port';
export { ChromeCdpTabControlPort } from './chrome-cdp-tab-control-port';
export { ChromeDebuggerEventSource, cdpRootTarget, ROOT_SESSION_ID } from './chrome-debugger-source';
export { ChromeHarEventSource } from './chrome-har-source';
export { ChromeWebRequestEventSource } from './chrome-webrequest-source';
export type { ConsoleEvalExecutor, ConsoleEvalOptions } from './console-eval';
export { createConsoleEval } from './console-eval';
export { deriveTabControlState } from './derive-tab-control-state';
export type { DevtoolsPortPresence, DevtoolsPortPresenceOptions } from './devtools-port-presence';
export { startDevtoolsPortPresence } from './devtools-port-presence';
export type { ExtensionTrafficLifecycles, ExtensionTrafficLifecyclesOptions } from './extension-traffic-lifecycles';
export { startExtensionTrafficLifecycles } from './extension-traffic-lifecycles';
export type { InspectorWindow, InspectorWindowOpenResult, InspectorWindowOptions } from './inspector-window';
export { startInspectorWindow } from './inspector-window';
export type { LifecycleHost } from './lifecycle-host';
export { startLifecycleHost } from './lifecycle-host';
export type { OwnBundleTerminalFloor, OwnBundleTerminalFloorOptions } from './own-bundle-terminal-floor';
export { startOwnBundleTerminalFloor } from './own-bundle-terminal-floor';
export type { TabInFront, TabInFrontEvent, TabInFrontOptions, TabInFrontSource } from './tab-in-front';
export { startTabInFront } from './tab-in-front';
export type { TabLifecycleBridgeOptions } from './tab-lifecycle-bridge';
export { installTabLifecycleBridge } from './tab-lifecycle-bridge';
export { originOfTab } from './tab-origin';
export type { TabSessionSources } from './tab-session-sources';
export { createTabSessionSources } from './tab-session-sources';
export type { TabOwner, TabSourceRouterOptions } from './tab-source-router';
export { TabSourceRouter } from './tab-source-router';
