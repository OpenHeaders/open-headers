/**
 * Shared component families — copy for components mounted by more than
 * one surface (workbench editors, panel quick-editors/value documents,
 * popup): the template-input family (`shared.templateInput.*` — the
 * `{{ref}}` field, suggestion popover, variable hover/create popovers,
 * selection menu) and the value-editors
 * family (`shared.valueEditors.*` — JWT/encoded-value modals, compact
 * editor, pair grid, detected-value titles + edit tooltips).
 *
 * Technical plane stays raw inside keyed sentences: `{{ns.*}}` reference
 * syntax, variable names, generator/claim names (iss, exp — RFC 7519
 * vocabulary), algorithm names (HS256…), encoding names in glossary
 * duty (Base64, JWT, Cache-Control, HSTS…), key caps and glyphs
 * (↑↓ / ↵ / ▾ / ⌘S), `header.payload.signature` format examples, and
 * dynamic-generator descriptions (core registry corpus — deferred).
 */

import { formatMessage, plural } from '../../runtime';
import type { Catalog } from '../../types';

export const sharedComponents = {
  // ── TemplateInput field chrome ─────────────────────────────────────
  'shared.templateInput.editValue': 'Edit value',
  'shared.templateInput.showValue': 'Show value',
  'shared.templateInput.hideValue': 'Hide value',
  'shared.templateInput.clearValue': 'Clear value',
  'shared.templateInput.unresolvedDot': 'Contains an unresolved variable',

  // ── Suggestion popover ─────────────────────────────────────────────
  'shared.templateInput.createNamed': 'Create “{name}” variable',
  'shared.templateInput.createNamedInScope': 'Create “{name}” variable in {scope}',
  'shared.templateInput.noMatches': 'No matches',
  'shared.templateInput.footerNavigate': '↑↓ navigate',
  'shared.templateInput.footerSelect': '↵ select',
  'shared.templateInput.footerClose': 'esc close',

  // ── Suggestion rows (previews + badges) ────────────────────────────
  'shared.templateInput.capturedAtRuntime': 'Captured at runtime',
  'shared.templateInput.totpPreview': 'TOTP {digits}-digit · {period}s',
  'shared.templateInput.totpPreviewIssuer': 'TOTP {digits}-digit · {period}s · {issuer}',
  'shared.templateInput.emptyValue': '(empty)',
  'shared.templateInput.staleBadge': 'stale',
  'shared.templateInput.needsRerunBadge': 'needs re-run',
  'shared.templateInput.disabledBadge': 'disabled',
  // Namespace-scaffold / reserved rows: core mints the English subtitle
  // for its own (locale-free) plane; the UI resolves these keys from the
  // row's kind + scope instead of rendering core's copy.
  'shared.templateInput.scaffold.vault': 'Add a secret',
  'shared.templateInput.scaffold.env': 'Add an environment variable',
  'shared.templateInput.scaffold.collection': 'Add a collection variable',
  'shared.templateInput.scaffold.workspace': 'Add a workspace variable',
  'shared.templateInput.scaffold.dynamic': 'Built-in generators — uuid, timestamp, …',
  'shared.templateInput.scaffold.call': 'Values of the call — method, path, headers, …',
  'shared.templateInput.reservedFile': 'File references coming soon',

  // ── Variable hover / create popover ────────────────────────────────
  'shared.templateInput.enterValue': 'Enter value',

  // ── Path parameter hover popover (the URL bar's `:name` token) ───
  'shared.templateInput.pathParam.blank': 'No value — the segment goes on the wire as written',
  'shared.templateInput.pathParam.unresolved': 'A reference inside has no value — sent as written',
  'shared.templateInput.pathParam.resolved': 'Replaces the :name segment on send',
  'shared.templateInput.foundIn': 'Found in:',
  'shared.templateInput.scopeFixedTooltip': 'Scope is fixed by the {prefix} prefix — edit the reference to change it.',
  'shared.templateInput.addToScope': 'Add to: {scope}',
  'shared.templateInput.addToPickScope': 'Add to: pick scope',
  'shared.templateInput.resolvedDefault': 'Resolved: default',
  'shared.templateInput.resolvedDefaultNoEnv': 'Resolved: default (no active env)',
  'shared.templateInput.noActiveEnvHint':
    'No environment selected — pick one in the env switcher to add an environment variable.',
  'shared.templateInput.noCollectionHint': 'No active collection — open a collection to add a collection variable.',

  // Resolved-scope labels (badge line in the hover popover).
  'shared.templateInput.scope.vault': 'Vault',
  'shared.templateInput.scope.vaultTotp': 'Vault · TOTP',
  'shared.templateInput.scope.environmentNamed': 'Environment · {name}',
  'shared.templateInput.scope.collectionNamed': 'Collection · {name}',
  'shared.templateInput.scope.workspace': 'Workspace',
  'shared.templateInput.scope.stepNamed': 'Step · {capture}',
  'shared.templateInput.scope.fileNamed': 'File · {name}',
  'shared.templateInput.scope.dynamic': 'Dynamic',
  'shared.templateInput.scope.unresolved': 'Unresolved',

  // Create-flow destination scopes ("Add to" picker).
  'shared.templateInput.createScope.environment': 'Environment',
  'shared.templateInput.createScope.collection': 'Collection',
  'shared.templateInput.createScope.workspace': 'Workspace',
  'shared.templateInput.createScope.vault': 'Vault',
  'shared.templateInput.createScope.noActiveEnvHint': 'no active env',

  // Why a reference is unresolved.
  'shared.templateInput.unresolved.emptyReference': 'Empty reference',
  'shared.templateInput.unresolved.unknownNamespace': 'Unknown namespace',
  'shared.templateInput.unresolved.dynamic':
    'No built-in generator by that name. Pick one from the {{dynamic.…}} suggestion list.',
  'shared.templateInput.unresolved.step': 'Only resolves while a Live Workflow chain is running.',
  'shared.templateInput.unresolved.envNotSet': 'Not set in environment "{name}".',
  'shared.templateInput.unresolved.noActiveEnv': 'No active environment is selected.',
  'shared.templateInput.unresolved.notDefined': 'Not defined in any scope.',
  // The card on a live reference: what fills it, where that stands, the one act.
  'shared.templateInput.live.filledBy': 'Filled by:',
  'shared.templateInput.live.step': 'step {id}',
  'shared.templateInput.live.noVariable': 'No workflow fills this yet.',
  'shared.templateInput.live.notRun': 'Not run yet.',
  'shared.templateInput.live.notRunInEnvironment': 'Not run in {name} yet.',
  'shared.templateInput.live.notRunNoEnvironment': 'Not run without an environment yet.',
  'shared.templateInput.live.running': 'Running now.',
  'shared.templateInput.live.failed': 'The last run failed.',
  'shared.templateInput.live.noValue': 'The last run found no value for this capture.',
  'shared.templateInput.live.variableOff': 'The variable is turned off.',
  'shared.templateInput.live.workflowOff': 'The workflow is turned off.',
  'shared.templateInput.live.workflowUnfinished': 'The workflow cannot run yet.',
  'shared.templateInput.live.workflowMissing': 'The workflow that filled this is gone.',
  'shared.templateInput.live.overridden': 'Overridden by hand. The workflow’s value is not used.',
  'shared.templateInput.live.override': 'Override…',
  'shared.templateInput.live.clearOverride': 'Clear override',
  'shared.templateInput.live.runAgain': 'Run again',
  // A reference to a value of the call, in a mock's answer.
  'shared.templateInput.call.filledByCall': 'Each call the mock answers fills it in.',
  'shared.templateInput.call.noMember': 'Names no value of the call, so it stays as written.',

  // Save dispatch results (update + create + toast surface).
  'shared.templateInput.save.pickScope': 'Pick a scope from "Add to"',
  'shared.templateInput.save.totpInVaultEditor': 'TOTP secrets must be edited in the Vault editor',
  'shared.templateInput.save.vaultKindChanged': 'Vault entry kind changed under us',
  'shared.templateInput.save.notEditable': 'Not editable',
  'shared.templateInput.save.noActiveEnv': 'No active environment',
  'shared.templateInput.save.noCollection': 'No collection in context',
  'shared.templateInput.save.saved': 'Saved',
  'shared.templateInput.save.duplicateName': 'A variable with that name already exists in this scope.',
  'shared.templateInput.save.notFound': 'Variable not found — it may have been deleted.',
  'shared.templateInput.save.failed': 'Save failed',

  // ── Set-as-variable popover + selection context menu ───────────────
  'shared.templateInput.setAsVariable': 'Set as variable',
  'shared.templateInput.setAsNewVariable': 'Set as new variable',
  'shared.templateInput.variableName': 'Variable name',
  'shared.templateInput.variableValue': 'Variable value',
  'shared.templateInput.valuePlaceholder': 'Value',
  'shared.templateInput.menu.cut': 'Cut',
  'shared.templateInput.menu.paste': 'Paste',

  // ── Value editors: shared chrome ───────────────────────────────────
  'shared.valueEditors.decoded': 'Decoded',
  'shared.valueEditors.encodedPreview': 'Encoded preview',
  'shared.valueEditors.cannotEncode': 'Cannot encode — the edited value is not valid for this type',
  'shared.valueEditors.encodedCopied': 'Encoded value copied to clipboard',
  'shared.valueEditors.copyFailed': 'Failed to copy to clipboard',
  'shared.valueEditors.openAsDocument': 'Open as document',
  'shared.valueEditors.decode': 'Decode',
  'shared.valueEditors.decodeChipView': 'View decoded — {title}',
  'shared.valueEditors.decodeChipEdit': 'Decode and edit — {title}',
  'shared.valueEditors.editJwt': 'Edit JWT',
  'shared.valueEditors.viewJwt': 'View JWT',

  // ── Value editors: glance popover ──────────────────────────────────
  'shared.valueEditors.glance.title': 'Decoded value',
  'shared.valueEditors.glance.openTab': 'Open in new tab',
  'shared.valueEditors.glance.openModal': 'Open as modal',
  'shared.valueEditors.glance.moreClaims': '+{count} more',
  'shared.valueEditors.glance.signatureElided': 'Signature not shown — open the document or modal for the full token.',

  // ── Value editors: pair grid ───────────────────────────────────────
  'shared.valueEditors.grid.name': 'Name',
  'shared.valueEditors.grid.key': 'Key',
  'shared.valueEditors.grid.value': 'Value',
  'shared.valueEditors.grid.flag': 'flag',
  'shared.valueEditors.grid.ariaNamePairs': 'Name/Value pairs',
  'shared.valueEditors.grid.ariaKeyPairs': 'Key/Value pairs',
  'shared.valueEditors.grid.ariaRowName': 'Row {row} name',
  'shared.valueEditors.grid.ariaRowKey': 'Row {row} key',
  'shared.valueEditors.grid.ariaRowValue': 'Row {row} value',
  'shared.valueEditors.grid.moveRowUp': 'Move row {row} up',
  'shared.valueEditors.grid.moveRowDown': 'Move row {row} down',
  'shared.valueEditors.grid.deleteRow': 'Delete row {row}',
  'shared.valueEditors.grid.addRow': 'Add row',

  // ── Value editors: JWT modal ───────────────────────────────────────
  'shared.valueEditors.jwt.title': 'JWT Editor',
  'shared.valueEditors.jwt.titleViewer': 'JWT',
  'shared.valueEditors.jwt.modified': 'Modified',
  'shared.valueEditors.jwt.decodeErrorTitle': 'Could not decode token',
  'shared.valueEditors.jwt.decoded': 'Decoded',
  'shared.valueEditors.jwt.encoded': 'Encoded',
  'shared.valueEditors.jwt.header': 'Header',
  'shared.valueEditors.jwt.payload': 'Payload',
  'shared.valueEditors.jwt.claims': 'Claims:',
  'shared.valueEditors.jwt.rawToken': 'Raw token',
  'shared.valueEditors.jwt.pasteOrEdit': 'Paste or edit the raw token',
  'shared.valueEditors.jwt.notDecodable': 'Not a decodable JWT',
  'shared.valueEditors.jwt.structure': 'Structure:',
  'shared.valueEditors.jwt.resignWithSecret': 'Re-sign with secret',
  'shared.valueEditors.jwt.algFromHeader': '{algorithm} from header',
  'shared.valueEditors.jwt.signingSecret': 'Signing secret',
  'shared.valueEditors.jwt.secretMemoryNote': 'Kept in memory only and discarded when the editor closes.',
  'shared.valueEditors.jwt.tokenExpired': 'Token expired',
  'shared.valueEditors.jwt.tokenNotExpired': 'Token not expired',
  'shared.valueEditors.jwt.expiredOn': 'Expired on {date}',
  'shared.valueEditors.jwt.expiresOn': 'Expires on {date}',
  'shared.valueEditors.jwt.resigned': 'Token re-signed with {algorithm}',
  'shared.valueEditors.jwt.resignedDescription':
    'Save writes the token signed with your secret — the preview above is exactly what gets saved.',
  'shared.valueEditors.jwt.cannotResign': 'Cannot re-sign this algorithm',
  'shared.valueEditors.jwt.cannotResignDescription':
    'Only HMAC algorithms (HS256, HS384, HS512) can be re-signed here. The original signature is carried over instead.',
  'shared.valueEditors.jwt.signError': 'Could not sign token',
  'shared.valueEditors.jwt.signatureInvalid': 'Signature no longer valid',
  'shared.valueEditors.jwt.signatureInvalidDescription':
    'The original signature is kept as-is, so servers that verify it will reject the edited token. Enter a signing secret to re-sign it.',
  'shared.valueEditors.jwt.copied': 'JWT copied to clipboard',

  // ── Value editors: detected-value titles ───────────────────────────
  'shared.valueEditors.valueTitle.jwt': 'JWT payload',
  'shared.valueEditors.valueTitle.urlEncoded': 'URL-encoded value',
  'shared.valueEditors.valueTitle.base64': 'Base64 value',
  'shared.valueEditors.valueTitle.hex': 'Hex-encoded value',
  'shared.valueEditors.valueTitle.timestamp': 'Unix timestamp',
  'shared.valueEditors.valueTitle.json': 'JSON value',
  'shared.valueEditors.valueTitle.jsonString': 'Quoted string',
  'shared.valueEditors.valueTitle.dataUri': 'Data URI',
  'shared.valueEditors.valueTitle.cookie': 'Cookie value',
  'shared.valueEditors.valueTitle.csp': 'Content Security Policy',
  'shared.valueEditors.valueTitle.httpDate': 'HTTP date',
  'shared.valueEditors.valueTitle.queryString': 'Query string',
  'shared.valueEditors.valueTitle.cacheControl': 'Cache-Control',
  'shared.valueEditors.valueTitle.hsts': 'Strict-Transport-Security',
  'shared.valueEditors.valueTitle.contentDisposition': 'Content-Disposition',
  'shared.valueEditors.valueTitle.link': 'Link header',
  'shared.valueEditors.valueTitle.authParams': 'Authorization parameters',
  'shared.valueEditors.valueTitle.acceptList': 'Accept list',

  // ── Scope-colors registry (canonical scope labels — badges, rows) ──
  'shared.scopeColors.vault': 'Vault secret',
  'shared.scopeColors.environment': 'Environment variable',
  'shared.scopeColors.collection': 'Collection variable',
  'shared.scopeColors.workspace': 'Workspace variable',
  'shared.scopeColors.live': 'Live variable (workflow-backed)',
  'shared.scopeColors.step': 'Workflow step capture',
  'shared.scopeColors.file': 'File reference',
  'shared.scopeColors.dynamic': 'Dynamic generator',
  'shared.scopeColors.call': 'Value of the call',

  // ── Value editors: in-field edit tooltips ──────────────────────────
  'shared.valueEditors.editTooltip.jwt': 'Edit as JWT',
  'shared.valueEditors.editTooltip.urlEncoded': 'Edit URL-encoded value',
  'shared.valueEditors.editTooltip.base64': 'Edit Base64 value',
  'shared.valueEditors.editTooltip.hex': 'Edit hex-encoded value',
  'shared.valueEditors.editTooltip.timestamp': 'Edit timestamp',
  'shared.valueEditors.editTooltip.json': 'Edit as JSON',
  'shared.valueEditors.editTooltip.jsonString': 'Edit quoted string',
  'shared.valueEditors.editTooltip.dataUri': 'Edit data URI content',
  'shared.valueEditors.editTooltip.cookie': 'Edit cookie pairs',
  'shared.valueEditors.editTooltip.csp': 'Edit CSP directives',
  'shared.valueEditors.editTooltip.httpDate': 'Edit HTTP date',
  'shared.valueEditors.editTooltip.queryString': 'Edit query pairs',
  'shared.valueEditors.editTooltip.cacheControl': 'Edit cache directives',
  'shared.valueEditors.editTooltip.hsts': 'Edit HSTS directives',
  'shared.valueEditors.editTooltip.contentDisposition': 'Edit disposition parameters',
  'shared.valueEditors.editTooltip.link': 'Edit links',
  'shared.valueEditors.editTooltip.authParams': 'Edit auth parameters',
  'shared.valueEditors.editTooltip.acceptList': 'Edit accept list',

  // ── Default entity names (multi-surface: sidebar create actions +
  //    save-modal prefilled collection create). 'User Templates' is NOT
  //    here — it identity-compares against the background seed and
  //    stays raw everywhere. ───────────────────────────────────────────
  'shared.defaults.newRulesCollection': 'New Rules Collection',
  'shared.defaults.newRequestsCollection': 'New Requests Collection',
  'shared.defaults.newEnvironment': 'New Environment',
  'shared.defaults.newSpec': 'New Specification',
  'shared.defaults.newMock': 'New Mock',

  // ── Rule-type registry (multi-surface: workbench create menus +
  //    overviews + command palette + tool-window info, popup
  //    AddRulePalette). Labels and descriptions single-source every
  //    create/picker menu; type ids and code badges (HDR…) stay raw. ──
  'shared.ruleTypes.header.label': 'Modify Headers',
  'shared.ruleTypes.header.description': 'Add, override, or remove HTTP headers',
  'shared.ruleTypes.requestBody.label': 'Modify API Request Body',
  'shared.ruleTypes.requestBody.description': 'Override or transform API request body (fetch/XHR only)',
  'shared.ruleTypes.response.label': 'Modify API Response',
  'shared.ruleTypes.response.description': 'Mock or modify API response status, body, and headers (fetch/XHR only)',
  'shared.ruleTypes.queryParam.label': 'Modify Query Params',
  'shared.ruleTypes.queryParam.description': 'Add, override, or remove URL parameters',
  'shared.ruleTypes.inject.label': 'Inject Script/Stylesheet',
  'shared.ruleTypes.inject.description': 'Inject JavaScript or CSS into pages',
  'shared.ruleTypes.ws.label': 'Modify WebSocket Messages',
  'shared.ruleTypes.ws.description': 'Replace, inject, or drop WebSocket frames (page sockets only)',
  'shared.ruleTypes.sse.label': 'Modify Server-Sent Events',
  'shared.ruleTypes.sse.description': 'Replace, inject, or drop SSE events (page streams only)',
  'shared.ruleTypes.block.label': 'Block Requests',
  'shared.ruleTypes.block.description': 'Prevent requests from completing',
  'shared.ruleTypes.redirect.label': 'Redirect Requests',
  'shared.ruleTypes.redirect.description': 'Redirect to a different URL',
  'shared.ruleTypes.delay.label': 'Delay Requests',
  'shared.ruleTypes.delay.description': 'Add latency to network requests (fetch/XHR only)',
  'shared.ruleTypes.auth.label': 'Answer Auth Challenge',
  'shared.ruleTypes.auth.description': 'Provide credentials for an HTTP/proxy auth challenge (requires Debug mode)',

  // ── Request-kind registry (workbench create menus that author a
  //    request without a destination in hand: tab-strip `+`, editor
  //    empty state). Labels single-source the four protocol rows; the
  //    code badges (HTTP / gRPC / WS / S.IO) stay raw. ──
  'shared.requestKinds.http.label': 'HTTP',
  'shared.requestKinds.grpc.label': 'gRPC',
  'shared.requestKinds.websocket.label': 'WebSocket',
  'shared.requestKinds.socketio.label': 'Socket.IO',
  'shared.requestKinds.mqtt.label': 'MQTT',
  'shared.requestKinds.graphql.label': 'GraphQL',

  // ── System rule-template registry (same surfaces as the rule types).
  //    Template keys, icons, conditions, and form values stay raw data;
  //    embedded code/URLs inside descriptions travel inside the value. ──
  'shared.ruleTemplates.blankRule': 'Blank Rule',

  'shared.ruleTemplates.folder.authentication': 'Authentication',
  'shared.ruleTemplates.folder.classics': 'Classics',
  'shared.ruleTemplates.folder.development': 'Development',
  'shared.ruleTemplates.folder.mocks': 'Made-up Responses',
  'shared.ruleTemplates.folder.errors': 'Errors',
  'shared.ruleTemplates.folder.realResponses': 'Real Responses',

  'shared.ruleTemplates.liveBearer.name': 'Bearer token kept fresh by a workflow',
  'shared.ruleTemplates.liveBearer.description':
    'Sends the live variable accessToken as a bearer token — create it and let a workflow keep it current.',
  'shared.ruleTemplates.apiAuth.name': 'API key from the vault',
  'shared.ruleTemplates.apiAuth.description': 'Sends X-API-Key from the vault — create a vault secret named API_KEY.',
  'shared.ruleTemplates.corsBypass.name': 'Allow cross-origin calls (CORS)',
  'shared.ruleTemplates.corsBypass.description':
    'Adds the response headers that let a page on another origin call this host.',
  'shared.ruleTemplates.removeCsp.name': 'Remove Content-Security-Policy',
  'shared.ruleTemplates.removeCsp.description':
    'Removes both Content-Security-Policy response headers, so an injected script can run.',
  'shared.ruleTemplates.envHeader.name': 'A header that follows the environment',
  'shared.ruleTemplates.envHeader.description':
    'Sends X-Tenant from the active environment — create an environment variable named TENANT.',
  'shared.ruleTemplates.noCache.name': 'No cache while developing',
  'shared.ruleTemplates.noCache.description':
    'Asks for a fresh copy on every request and tells the browser to keep none.',
  'shared.ruleTemplates.customUa.name': 'Mobile User-Agent',
  'shared.ruleTemplates.customUa.description':
    "Sends a phone browser's User-Agent, so the site serves its mobile page.",
  'shared.ruleTemplates.restBodyOverride.name': 'Replace a JSON body',
  'shared.ruleTemplates.restBodyOverride.description': 'Replaces the request body with a fixed JSON note.',
  'shared.ruleTemplates.graphqlOverride.name': "Pin one GraphQL operation's variables",
  'shared.ruleTemplates.graphqlOverride.description':
    'Replaces the body of the CreateNote operation; every other operation passes.',
  'shared.ruleTemplates.bodyAddField.name': 'Add a field to every POST',
  'shared.ruleTemplates.bodyAddField.description':
    'A short function that adds one field to the JSON body of each POST.',
  'shared.ruleTemplates.mock200.name': 'Mock an endpoint that does not exist yet',
  'shared.ruleTemplates.mock200.description':
    'Answers /api/notes with a list of notes; the request never leaves the browser.',
  'shared.ruleTemplates.mockEmpty.name': 'Empty list',
  'shared.ruleTemplates.mockEmpty.description': 'Answers /api/notes with an empty list, to see the empty state.',
  'shared.ruleTemplates.mockGraphql.name': 'Mock one GraphQL operation',
  'shared.ruleTemplates.mockGraphql.description':
    'Answers the ViewerNotes operation from here; every other operation reaches the server.',
  'shared.ruleTemplates.mock401.name': 'Signed out (401)',
  'shared.ruleTemplates.mock401.description':
    'Answers /api/notes with 401, to see what the page does when the session ends.',
  'shared.ruleTemplates.mock429.name': 'Rate limited (429)',
  'shared.ruleTemplates.mock429.description': 'Answers /api/notes with 429 and a Retry-After header of 30 seconds.',
  'shared.ruleTemplates.mock500.name': 'Server error on demand',
  'shared.ruleTemplates.mock500.description': 'Answers /api/notes with 500, to see the error screen.',
  'shared.ruleTemplates.mockDynamic.name': 'Edit the real response',
  'shared.ruleTemplates.mockDynamic.description': 'A short function that changes one field of the real JSON response.',
  'shared.ruleTemplates.mockDynamicGraphql.name': 'A GraphQL answer with one field in error',
  'shared.ruleTemplates.mockDynamicGraphql.description':
    'A short function that keeps the real data and adds one entry to errors.',
  'shared.ruleTemplates.addDebug.name': 'Debug flag on API calls',
  'shared.ruleTemplates.addDebug.description': 'Adds debug=true to every call under /api.',
  'shared.ruleTemplates.featureFlag.name': 'Turn a feature flag on',
  'shared.ruleTemplates.featureFlag.description': 'Adds feature=new-editor to the address of every page on the site.',
  'shared.ruleTemplates.envRibbon.name': 'Environment ribbon',
  'shared.ruleTemplates.envRibbon.description': 'Draws a colored strip reading STAGING across the top of the page.',
  'shared.ruleTemplates.seedFlags.name': 'Feature flags before the app starts',
  'shared.ruleTemplates.seedFlags.description':
    "Writes flags into localStorage before the page's own scripts read them.",
  'shared.ruleTemplates.consoleLogger.name': 'Log every fetch',
  'shared.ruleTemplates.consoleLogger.description': 'Logs each fetch call the page makes to the console.',
  'shared.ruleTemplates.wsInjectOpen.name': 'A server message when the socket opens',
  'shared.ruleTemplates.wsInjectOpen.description':
    'Delivers one message to the page, as if the server sent it, when the socket opens.',
  'shared.ruleTemplates.wsRewrite.name': 'Rewrite a matching message',
  'shared.ruleTemplates.wsRewrite.description': 'Replaces each incoming message that contains "change":"updated".',
  'shared.ruleTemplates.wsDrop.name': 'Drop matching messages',
  'shared.ruleTemplates.wsDrop.description': 'Drops each incoming message that contains heartbeat.',
  'shared.ruleTemplates.sseInjectOpen.name': 'An event when the stream opens',
  'shared.ruleTemplates.sseInjectOpen.description': 'Delivers one event named notification when the stream opens.',
  'shared.ruleTemplates.sseRewrite.name': "Replace an event's data",
  'shared.ruleTemplates.sseRewrite.description': 'Replaces the data of every event named update.',
  'shared.ruleTemplates.blockTrackers.name': 'Analytics off while testing',
  'shared.ruleTemplates.blockTrackers.description':
    'Blocks scripts and calls to two analytics hosts, so test sessions stay out of the numbers.',
  'shared.ruleTemplates.blockDependency.name': 'Break one dependency',
  'shared.ruleTemplates.blockDependency.description':
    'Blocks scripts from one host, to see how the page copes without it.',
  'shared.ruleTemplates.redirectDomain.name': 'Production page, local build',
  'shared.ruleTemplates.redirectDomain.description':
    "Loads the site's /assets files from the server on localhost:5173 — the browser asks once before the page may reach your machine.",
  'shared.ruleTemplates.redirectEnv.name': "API calls to the environment's server",
  'shared.ruleTemplates.redirectEnv.description':
    "Sends /api calls to the environment's server — create an environment variable named API_URL.",
  'shared.ruleTemplates.slowApi.name': 'Slow API (2 s)',
  'shared.ruleTemplates.slowApi.description': 'Adds two seconds to each call under /api, to see loading states.',
  'shared.ruleTemplates.authStaging.name': 'Staging sign-in from the vault',
  'shared.ruleTemplates.authStaging.description':
    "Answers the browser's password prompt on a tab in Debug mode — create STAGING_USER in the environment and STAGING_PW in the vault.",

  // ── The sample request collection — API Requests' starting content.
  //    Identifiers (baseUrl, accessToken) stay as written in every locale.
  'shared.sampleCollection.name': 'Notes sample',
  'shared.sampleCollection.folder.http': 'Notes over HTTP',
  'shared.sampleCollection.folder.graphql': 'Notes over GraphQL',
  'shared.sampleCollection.signIn.name': 'Sign in',
  'shared.sampleCollection.signIn.description':
    'Trades the API key in the vault for a token. The workflow "{workflow}" sends this request and fills the live variable accessToken, which the other requests send. The mock that came with this collection answers its HTTP requests and its first GraphQL query once it is started. The other requests need a server of your own, set as baseUrl on the collection.',
  'shared.sampleCollection.listNotes.name': 'List notes',
  'shared.sampleCollection.readNote.name': 'Read a note',
  'shared.sampleCollection.createNote.name': 'Create a note',
  'shared.sampleCollection.viewerNotes.name': 'The signed-in user and their notes',
  'shared.sampleCollection.noteCreated.name': 'A note is created',
  'shared.sampleCollection.noteEvents.name': 'Note events',
  'shared.sampleCollection.subscribe.name': 'Follow a tag',
  'shared.sampleCollection.joinRoom.name': 'Join a room',
  'shared.sampleCollection.noteTopics.name': 'Note events by topic',
  'shared.sampleCollection.noteUpdated.name': 'A note is updated',
  'shared.sampleCollection.folder.workflow': 'Notes in a workflow',
  'shared.sampleCollection.createNoteStep.name': 'Create a note to read back',
  'shared.sampleCollection.readCreatedNote.name': 'Read the created note',
  'shared.sampleCollection.inWorkflow.description':
    'Reads what the steps before it captured, so it is sent as a step of a workflow, not by itself.',
  'shared.sampleCollection.example.name': 'Create a note, then read it back',
  'shared.sampleCollection.workflow.name': 'Keep the token fresh',
  'shared.sampleCollection.mock.answer.token': 'Token',
  'shared.sampleCollection.mock.answer.noApiKey': 'No API key',
  'shared.sampleCollection.mock.answer.viewerNotes': 'The user and their notes',
  'shared.sampleCollection.mock.answer.otherOperation': 'Any other operation',
  'shared.sampleCollection.add': 'Add the sample collection',
  'shared.sampleCollection.menu': 'Sample Collection',
  'shared.sampleCollection.added':
    'Added "{name}" with its Protobuf spec and its mock — start the mock before you send.',
  'shared.sampleCollection.addedWithKey':
    'Added "{name}" with its Protobuf spec, its mock and a sample API_KEY in the vault — start the mock before you send.',
  'shared.sampleCollection.addedWithWorkflow':
    'Added "{name}" with its Protobuf spec, its mock, the workflow "{workflow}" and the live variable accessToken — start the mock before you send.',
  'shared.sampleCollection.addedWithWorkflowAndKey':
    'Added "{name}" with its Protobuf spec, its mock, the workflow "{workflow}", the live variable accessToken and a sample API_KEY in the vault — start the mock before you send.',
  'shared.sampleCollection.partial': 'Added "{name}" with gaps — {created} created, {failed} failed.',
  'shared.sampleCollection.failed': 'Could not add the sample collection.',

  // ── Dock-layout chrome (shared shell: workbench + devtools panel).
  //    Slot labels feed the Move-to submenu, drop-zone overlays, and
  //    the restore rows on both surfaces. ────────────────────────────
  'shared.dock.slot.leftTop': 'Left Top',
  'shared.dock.slot.leftBottom': 'Left Bottom',
  'shared.dock.slot.rightTop': 'Right Top',
  'shared.dock.slot.rightBottom': 'Right Bottom',
  'shared.dock.slot.bottomLeft': 'Bottom Left',
  'shared.dock.slot.bottomRight': 'Bottom Right',
  // Stacked (rows) bottom-split names for the same two slots.
  'shared.dock.slot.bottomTop': 'Bottom Upper',
  'shared.dock.slot.bottomBottom': 'Bottom Lower',
  'shared.dock.hide': 'Hide',
  'shared.dock.moveTo': 'Move to',
  'shared.dock.currentSlot': 'current slot',
  'shared.dock.showToolWindowNames': 'Show Tool Window Names',
  'shared.dock.hideThisDock': 'Hide this dock',
  'shared.dock.closeDock': 'Close dock',
  'shared.dock.panelOptions': 'Panel options',
  'shared.dock.hidePanel': 'Hide panel',

  // ── Docs panel chrome (shared reader: workbench + devtools panel).
  //    Registry titles/summaries resolve per-surface via the
  //    raw-or-key DocSection idiom; these are the reader's own
  //    labels. Key caps / chords (↑↓ ↵ esc ← →) stay raw. ─────────────
  'shared.docs.title': 'Docs',
  'shared.docs.back': 'Back',
  'shared.docs.searchPlaceholder': 'Search docs',
  'shared.docs.noAnswers': 'Nothing matches “{term}”.',
  'shared.docs.insideAPage': 'Inside a page',
  'shared.docs.partIn': 'in {page}',
  'shared.docs.pageCount': ({ count }, locale) =>
    plural(locale, Number(count), {
      one: '{count} page',
      other: '{count} pages',
    }),
  'shared.docs.newArea': 'new',
  'shared.docs.previous': 'Previous',
  'shared.docs.next': 'Next',
  'shared.docs.previousPage': 'Previous: {title}',
  'shared.docs.nextPage': 'Next: {title}',

  // ── Docs section primitives (shared: workbench + devtools panel).
  //    Callout kind labels, the Example block's structural labels, the
  //    surface-context banner, and the in-section TOC header. The DNR
  //    engine tag, BrowserTag versions, and every SVG-internal label
  //    (incl. the surface-glyph <title>s) stay raw. ────────────────────
  'shared.docs.callout.note': 'Note',
  'shared.docs.callout.warning': 'Warning',
  'shared.docs.callout.tip': 'Tip',
  'shared.docs.callout.limitation': 'Limitation',
  'shared.docs.example.rule': 'Rule:',
  'shared.docs.example.before': 'Before:',
  'shared.docs.example.after': 'After:',
  'shared.docs.example.appliesTo': 'Applies to:',
  'shared.docs.example.wontApply': "Won't apply:",
  'shared.docs.example.suggestion': 'Suggestion:',
  'shared.docs.onThisPage': 'On this page',
  'shared.docs.copyCode': 'Copy code',
  'shared.docs.surfaces.header': "Where you'll see this",
  'shared.docs.surfaces.popup': 'Popup',
  'shared.docs.surfaces.sidePanel': 'Side panel',
  'shared.docs.surfaces.workbench': 'Workbench',
  'shared.docs.surfaces.devtools': 'DevTools',
  'shared.docs.engineScript': 'Script-based',

  // ── Split-layout orientation (shared/split-layout) — overflow-menu
  //    entries for the two-pane split direction. ─────────────────────
  'shared.splitLayout.horizontal': 'Horizontal layout — side by side',
  'shared.splitLayout.vertical': 'Vertical layout — stacked',

  // ── Desktop teaser (shared/desktop-teaser) — placeholder body for
  //    capability-gated features on browser hosts: per-feature
  //    explainer + the download CTA. ──────────────────────────────────
  // Grouped-timeline row window — the per-group escape hatch when the
  // rows-per-group limit hides a group's older messages (gRPC + WS
  // message timelines share these).
  'shared.timelineGroup.showOlder': 'Show {count} older',
  // Compose-editor toolbar wrap toggle — shared by every request
  // editor's Monaco compose surface.
  'shared.codeEditor.wrap': 'Wrap',
  'shared.codeEditor.find': 'Find',
  'shared.codeEditor.replace': 'Replace',
  'shared.codeEditor.format': 'Format',
  'shared.codeEditor.formatUnavailableTitle': 'No formatter for this format',
  'shared.codeEditor.formatUnavailableHint': 'Pick a structured format, like JSON, then format again.',
  'shared.codeEditor.formatNotDetectedHint':
    'The message is not JSON. Pick a structured format, like JSON, to format it.',
  // The Format action's refusal alert title — the parse error's
  // own text rides the description verbatim.
  'shared.codeEditor.formatError': 'Cannot format — parse error',
  // The compose toolbars' "Editor" dropdown — live display knobs,
  // grouped by scope (the pane-local Wrap vs the global editor.*
  // settings the Settings page also edits).
  'shared.editorMenu.label': 'Editor',
  'shared.editorMenu.viewerLabel': 'Viewer',
  'shared.editorMenu.tooltip': 'Display options',
  'shared.editorMenu.settings': 'Settings',
  'shared.editorMenu.thisEditor': 'This editor',
  'shared.editorMenu.thisViewer': 'This viewer',
  'shared.editorMenu.allEditors': 'All editors',
  'shared.editorMenu.lineNumbers': 'Line numbers',
  'shared.editorMenu.whitespace': 'Whitespace',
  'shared.editorMenu.lineEnds': 'Line endings',
  'shared.editorMenu.stickyScroll': 'Sticky scroll',
  'shared.timelineGroup.showNewestOnly': 'Show only the newest {count}',
  // Peer-execute refusal notice — the host-aware reading of the wire's
  // two-tier opt-in refusal (the quoted phrases are the settings rows'
  // own labels, verbatim).
  'shared.peerExecute.localDisabled':
    'Sending from this device’s browsers is turned off in the desktop app. Enable "Allow this device’s browsers to send requests" under Backup and Sync › Your devices.',
  'shared.peerExecute.remoteDisabled':
    'Sending from other devices is turned off on the connected host. Enable "Allow other connected devices to send requests" in its Backup and Sync › Your devices on that machine.',
  'shared.peerExecute.enableCta': 'Enable in the desktop app',
  // The remote tier answered by a standalone server — its switch lives
  // in the admin console; the served tab opens it in place, every
  // other host offers the server's page.
  'shared.peerExecute.serverDisabled':
    'Running requests for connected devices is turned off on {place}. An administrator can turn it on under Administration › Server.',
  'shared.peerExecute.openServerAdmin': 'Open Administration',
  'shared.peerExecute.openPlace': 'Open {place}',
  // ── Execution place (the place button after Save) ───────────────────
  'shared.executionPlace.info': 'Where this request runs',
  'shared.executionPlace.tip.localBrowser': 'Runs locally: in this browser extension',
  'shared.executionPlace.tip.localDesktop': 'Runs locally: in the desktop app',
  'shared.executionPlace.tip.remoteServer': 'Runs remotely: on {place}',
  'shared.executionPlace.tip.needsPlace': 'Cannot run here: needs the desktop app or a server',
  'shared.executionPlace.tip.notForwarded': 'Not available on {place} yet',
  'shared.executionPlace.tip.unavailable': 'Not available here',
  'shared.executionPlace.tip.cannotRunOn': 'Cannot run on {place} yet',
  'shared.executionPlace.tip.serverOff': 'Not on a server: turned off in Settings',
  'shared.executionPlace.role.here': 'this device',
  'shared.executionPlace.role.desktopApp': 'the desktop app',
  'shared.executionPlace.role.server': 'the server',
  'shared.executionPlace.reason.runsHere': 'Runs in this app, on this computer.',
  'shared.executionPlace.reason.runsHereBrowser': 'Runs in the extension, on this computer.',
  'shared.executionPlace.reason.runsHerePageRealm': 'Runs in the extension over the browser socket, on this computer.',
  'shared.executionPlace.reason.contextSend':
    'Sent by {place}, the connected back-end, and resolved there. The target sees that machine’s address and network location.',
  'shared.executionPlace.reason.companionRequired':
    'Connect the desktop app to invoke — composing and saving works here.',
  'shared.executionPlace.reason.tcpScheme':
    'mqtt:// and mqtts:// open a raw TCP socket the browser cannot. Open this request in the desktop app, or switch to ws:// or wss:// to connect here.',
  'shared.executionPlace.reason.sessionNotForwarded': 'Sessions are not forwarded to {place} yet.',
  'shared.executionPlace.reason.noRuntime': 'This request kind runs on the desktop app or a server.',
  'shared.executionPlace.reason.delegatedDesktopApp':
    'Runs on the desktop app. This browser fills in the request first, then hands it to the desktop app on this computer, which opens the connection.',
  'shared.executionPlace.reason.delegatedServer':
    'Runs on {place}. The request is filled in here first, variables and secrets included, then sent to {place}, which opens the connection.',
  'shared.executionPlace.reason.delegatedServerSecrets': ({ place, count }, locale) =>
    formatMessage(
      plural(locale, Number(count), {
        one: 'Runs on {place}. The request is filled in here first, variables and secrets included — {count} value from a secret manager among them — then sent to {place}, which opens the connection.',
        other:
          'Runs on {place}. The request is filled in here first, variables and secrets included — {count} values from secret managers among them — then sent to {place}, which opens the connection.',
      }),
      { place },
    ),
  'shared.executionPlace.picker.title': 'Run request on',
  'shared.executionPlace.roster.browser': 'Browser extension',
  'shared.executionPlace.roster.desktopApp': 'Desktop app',
  'shared.executionPlace.roster.server': 'Server',
  'shared.executionPlace.roster.reason.kindNotHere': 'This request kind cannot run in the browser',
  'shared.executionPlace.roster.reason.desktopNotRunning': 'Not running',
  'shared.executionPlace.roster.reason.desktopNotPaired': 'Not paired',
  'shared.executionPlace.roster.reason.desktopNotInstalled': 'Not installed',
  'shared.executionPlace.roster.reason.desktopConnecting': 'Connecting…',
  'shared.executionPlace.roster.reason.desktopUnavailable': 'Not connected',
  'shared.executionPlace.roster.reason.desktopNoMocks': 'Update to run mocks',
  'shared.executionPlace.roster.reason.noServer': 'Available in a server workspace',
  'shared.executionPlace.roster.reason.serverNotConnected': 'Not connected',
  'shared.executionPlace.roster.reason.notForwarded': 'Not available here yet',
  // The served tab's discovery rows — the place exists on another
  // surface, never for this tab; the rung installs it.
  'shared.executionPlace.roster.reason.inExtension': 'Available in the browser extension',
  'shared.executionPlace.roster.reason.inDesktopApp': 'Available in the desktop app',
  'shared.executionPlace.roster.install': 'Install',
  'shared.executionPlace.roster.openSync': 'Open Backup and Sync',
  'shared.executionPlace.roster.reset': 'Reset to automatic',
  'shared.executionPlace.roster.seeDocs': 'See docs',
  // The Server row when this device's own switch withholds it — the
  // action opens that Settings row.
  'shared.executionPlace.roster.reason.serverOff': 'Turned off in Settings',
  'shared.executionPlace.roster.openSettings': 'Open Settings',
  'shared.executionPlace.hint.cannotRunHere':
    'This request cannot run in the browser. Run it on the desktop app or a server.',
  'shared.executionPlace.hint.choose': 'Choose where it runs',
  // The hint's headline when the user chose a place the surface cannot
  // honour — the request could run here; the choice says elsewhere.
  'shared.executionPlace.hint.setTo': 'This request is set to run on {place}.',
  'shared.executionPlace.knob.cookieJar': 'the cookie jar',
  'shared.executionPlace.knobsNotApplied': 'Not applied on {place}: {knobs}.',
  'shared.executionPlace.reason.serverOff': 'Running requests on a server is turned off in Settings on this device.',
  'shared.executionPlace.reason.preferenceUnavailable':
    'This request is set to run on {place}, which cannot run it from here yet.',
  // A mock's words on the same button: it is started, not sent.
  'shared.executionPlace.mock.picker.title': 'Run mock on',
  'shared.executionPlace.mock.tip.needsPlace': 'Cannot run here: needs the desktop app',
  'shared.executionPlace.mock.reason.companionRequired':
    'Connect the desktop app to start this mock — editing and saving work here.',
  'shared.executionPlace.mock.reason.updateRequired':
    'Update the desktop app to start this mock — editing and saving work here.',
  'shared.executionPlace.mock.reason.delegatedDesktopApp':
    'Runs on the desktop app. This browser hands it the mock and the values it names, and the desktop app on this computer answers the calls.',
  'shared.executionPlace.mock.roster.reason.serverNoAddress': 'No address for mocks',
  'shared.executionPlace.mock.reason.delegatedServer':
    'Runs on {place}. This browser hands it the mock and the values it names, secrets included, and {place} answers the calls.',
  'shared.executionPlace.mock.reason.delegatedServerFromDesktopApp':
    'Runs on {place}. The desktop app hands it the mock and the values it names, secrets included, and {place} answers the calls.',
  'shared.executionPlace.mock.hint.setTo': 'This mock is set to run on {place}.',
  'shared.executionPlace.mock.reason.preferenceUnavailable':
    'This mock is set to run on {place}, which cannot run it from here yet.',
  'shared.executionPlace.mock.roster.reason.kindNotHere': 'A mock cannot run in the browser',
  'shared.executionPlace.mock.hint.cannotRunHere': 'A mock cannot run in the browser. Run it on the desktop app.',
  // A workflow's words on the same button: every step's connection opens at the one place.
  'shared.executionPlace.workflow.picker.title': 'Run workflow on',
  'shared.executionPlace.workflow.roster.reason.kindNotHere': 'A step of this workflow cannot run in the browser',
  'shared.executionPlace.workflow.hint.cannotRunHere':
    'This workflow holds a step that cannot run in the browser. Run it on the desktop app or a server.',
  'shared.executionPlace.workflow.hint.setTo': 'This workflow is set to run on {place}.',
  'shared.executionPlace.workflow.reason.preferenceUnavailable':
    'This workflow is set to run on {place}, which cannot run it from here yet.',
  'shared.executionPlace.workflow.reason.delegatedDesktopApp':
    'Runs on the desktop app. This browser fills in each step first, then hands it to the desktop app on this computer, which opens the connection.',
  'shared.executionPlace.workflow.reason.delegatedServer':
    'Runs on {place}. Each step is filled in here first, variables and secrets included, then sent to {place}, which opens the connection.',
  'shared.executionPlace.workflow.reason.delegatedServerSecrets': ({ place, count }, locale) =>
    formatMessage(
      plural(locale, Number(count), {
        one: 'Runs on {place}. Each step is filled in here first, variables and secrets included — {count} value from a secret manager among them — then sent to {place}, which opens the connection.',
        other:
          'Runs on {place}. Each step is filled in here first, variables and secrets included — {count} values from secret managers among them — then sent to {place}, which opens the connection.',
      }),
      { place },
    ),
  'shared.executionPlace.workflow.reason.tcpScheme':
    'A Listen step of this workflow opens a raw TCP socket (mqtt:// or mqtts://) the browser cannot. Connect the desktop app or a server to run it.',
  'shared.desktopTeaser.cta': 'Download the desktop app',
  'shared.desktopTeaser.openApp': 'Open in the desktop app',
  'shared.desktopTeaser.launchApp': 'Open the desktop app',
  'shared.desktopTeaser.otherPlatforms': 'Other platforms and channels',
  'shared.desktopTeaser.badge': 'Desktop app',
  'shared.desktopTeaser.terminal.title': 'Integrated terminal',
  'shared.desktopTeaser.terminal.body':
    'Open a real terminal inside your workspace — your own shell, running locally right next to your rules and requests.',
  'shared.desktopTeaser.git.title': 'Git history',
  'shared.desktopTeaser.git.body': 'Browse your workspace’s commit timeline, with per-commit detail and file diffs.',
  'shared.desktopTeaser.commit.title': 'Commit',
  'shared.desktopTeaser.commit.body':
    'Review and commit your workspace’s changes — a checkable file tree with per-file diffs and a commit message box.',
  'shared.desktopTeaser.proxy.title': 'Capture proxy',
  'shared.desktopTeaser.proxy.body':
    'Capture live HTTP(S) traffic with the built-in proxy and inspect every request as it happens.',
  'shared.desktopTeaser.mcp.title': 'AI · MCP Server',
  'shared.desktopTeaser.mcp.body': 'Connect AI assistants to your workspaces through the built-in MCP server.',
  'shared.desktopTeaser.liveNetwork.title': 'Live Network',
  'shared.desktopTeaser.liveNetwork.body':
    'Watch a browser tab’s traffic live in the desktop app, streamed from the extension — no DevTools needed.',
  'shared.desktopTeaser.secretManagers.title': 'Secret managers',
  'shared.desktopTeaser.secretManagers.body':
    'Keep credentials in your secret manager and reference them from the Vault. The desktop app holds the connections and resolves them for this browser on this computer.',
  'shared.desktopTeaser.activityMonitor.title': 'Activity Monitor',
  'shared.desktopTeaser.activityMonitor.body':
    'See what the desktop app is running and what each part costs — its processes with their CPU and memory, live.',
  'shared.desktopTeaser.serverAdmin.title': 'Administration',
  'shared.desktopTeaser.serverAdmin.body':
    'Manage users, paired devices and workspace access in the admin console that ships with the desktop app.',
  'shared.desktopTeaser.license.title': 'License',
  'shared.desktopTeaser.license.body':
    'A server admits its first 6 people free, and a license adds seats for a larger team. The desktop app runs a server of your own, and manages its seats and its license.',

  // ── Settings rows ──────────────────────────────────────────────────
  'shared.settingsRows.enabled': 'Enabled',
  'shared.settingsRows.disabled': 'Disabled',
  'shared.settingsRows.reset': 'Reset {label} to default',
} as const satisfies Catalog;
