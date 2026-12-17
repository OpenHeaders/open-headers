/**
 * Content-script generators for rules that can't use declarativeNetRequest.
 *
 * Two injection strategies coexist:
 *
 *   1. Real-function injection (static delay/request-body/response/
 *      header-merge, ws, sse) — `{func, args}` passed straight to
 *      `chrome.scripting.executeScript({world:'MAIN'})`. The func runs in the
 *      page MAIN world with extension privilege WITHOUT an inline <script> tag,
 *      so it is not subject to the page's CSP. Self-contained: serialized via
 *      `Function.prototype.toString` and re-parsed in the page, so it cannot
 *      reference module scope: what wrappers share, `oh-setup` puts on the page.
 *
 *   2. Inline-script injection (dynamic request-body/response) — a string of
 *      JavaScript wrapped in a page-side <script> tag (or a CDP bootstrap
 *      source). Needed because these embed user-authored JS. CSP-bound on the
 *      onCommitted path; CSP-safe as a bootstrap source.
 *
 * Which requests a rule takes is compiled by `@openheaders/core/utils`
 * (`compilePageRequestGate`, `compilePageReplyGate`) and tested in the page by
 * the ONE matcher `oh-setup` installs — a wrapper holds no matching of its own.
 *
 * On match, each generator reports a fire through the ONE dispatcher `oh-setup`
 * installs at `window.__ohOrig.fire` ({@link ./setup}): a CDP-attached tab
 * exposes a private `Runtime.addBinding` global (captured by oh-setup), so the
 * fire reaches the debugger invisibly to the page; otherwise it falls back to
 * `window.postMessage({__ohFire:true,...})`, which the always-on ISOLATED
 * fire-bridge content script relays to the background tab-telemetry service.
 *
 * This barrel is the `@openheaders/rule-engine/content-scripts` public surface;
 * the per-family modules + shared `types`/`inline-helpers` are internal.
 */

export type { FuncInjection, Injection, InlineScriptInjection } from '../builders/types';
export { buildDelayInjection } from './delay';
export { buildHeaderMergeInjection, extractHeaderMerges } from './header-merge';
export { buildPageInjection } from './page-injection';
export { buildRequestBodyInjection } from './request-body';
export { buildResponseInjection } from './response';
export type { SendAgainConfig, SendAgainOutcome } from './send-again';
export { buildSendAgainInjection } from './send-again';
export { buildResetInjection, buildSetupInjection, OH_BINDING } from './setup';
export { buildSseInjection } from './sse';
export type { SocketActConfig, SocketActOutcome } from './stream-send';
export { SOCKET_SEND_FUNCTIONS } from './stream-send';
export { compileTerminalGates } from './terminal-shadow';
export type { PageContext } from './types';
export { buildWsInjection } from './ws';
