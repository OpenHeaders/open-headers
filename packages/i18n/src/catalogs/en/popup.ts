/**
 * Popup namespace — extension popup / side panel surface (Phase B).
 * Technical-plane vocabulary (header names, methods, resource-type
 * parity labels, TSV export headers, key caps) stays literal in the
 * components per the plan's English boundary.
 */

import { plural } from '../../runtime';
import type { Catalog } from '../../types';

export const popup = {
  // ── Header ─────────────────────────────────────────────────────────
  'popup.header.switchFailed': 'Could not switch view',
  'popup.header.switchToSidePanel': 'Switch to side panel (stays open as you browse)',
  'popup.header.switchToPopup': 'Switch to popup mode (toolbar click)',
  'popup.header.rulesResumed': 'Rules execution resumed',
  'popup.header.rulesPaused': 'Rules execution paused',
  'popup.header.resumeRules': 'Resume rules execution',
  'popup.header.pauseRules': 'Pause all rules (preserves individual rule settings)',
  'popup.header.openSettings': 'Open settings',
  'popup.header.notifications': 'Notifications',
  'popup.header.openNotifications': 'Open notifications',
  'popup.header.activeWorkspace': 'Active workspace: {name}',

  // ── Shared status vocabulary ───────────────────────────────────────
  'popup.status.active': 'Active',
  'popup.status.paused': 'Paused',

  // ── Home ───────────────────────────────────────────────────────────
  'popup.home.openWorkspace': 'Open workspace',
  'popup.home.openWorkspaceHint': 'Switches to its tab when it is open',
  'popup.home.open': 'Open',
  'popup.home.noRules': 'No rules yet',
  'popup.home.rulesOnTab': ({ rules, applying }, locale) =>
    `${plural(locale, Number(rules), { one: '{count} rule', other: '{count} rules' })} · ${plural(locale, Number(applying), { one: '{count} applies on this tab', other: '{count} apply on this tab' })}`,
  'popup.home.requestsFact': ({ requests, collections }, locale) =>
    `${plural(locale, Number(requests), { one: '{count} request', other: '{count} requests' })} · ${plural(locale, Number(collections), { one: '{count} collection', other: '{count} collections' })}`,
  'popup.home.workflowsFact': ({ count }, locale) =>
    plural(locale, Number(count), { one: '{count} workflow', other: '{count} workflows' }),
  'popup.home.noWorkflows': 'No workflows yet',
  'popup.home.devtoolsFact': 'Every request of this tab, live',
  'popup.home.inspect': 'Inspect this tab',
  'popup.home.inspectShort': 'Inspect',

  // ── Footer ─────────────────────────────────────────────────────────
  'popup.footer.tagline': 'Like it should be',
  'popup.footer.keyboardShortcuts': 'Keyboard shortcuts',
  'popup.footer.systemStatus': 'System',

  // ── Desktop watch privacy indicator ────────────────────────────────
  'popup.desktopWatch.label': 'Desktop viewing',
  'popup.desktopWatch.tooltip':
    'The Open Headers desktop app is currently viewing this browser in its Traffic panel. Click to open Settings — “Let the desktop app view this browser” is the off switch.',
  'popup.desktopWatch.aria': 'Desktop app is viewing this browser — open settings',

  // ── Condition vocabulary (rule condition field labels) ─────────────
  'popup.conditions.short.urlFilter': 'URL',
  'popup.conditions.short.urlRegex': 'Regex',
  'popup.conditions.short.requestDomains': 'Domain',
  'popup.conditions.short.excludeRequestDomains': 'Excl Domain',
  'popup.conditions.short.initiatorDomains': 'From',
  'popup.conditions.short.excludeInitiatorDomains': 'Excl From',
  'popup.conditions.short.requestMethods': 'Method',
  'popup.conditions.short.excludeRequestMethods': 'Excl Method',
  'popup.conditions.short.resourceTypes': 'Resource',
  'popup.conditions.short.excludeResourceTypes': 'Excl Resource',
  'popup.conditions.short.domainType': 'Domain Type',
  'popup.conditions.short.responseHeader': 'Resp Hdr',
  'popup.conditions.short.excludeResponseHeader': 'Excl Resp Hdr',

  // ── Add Rule palette ───────────────────────────────────────────────
  'popup.palette.blankRule': 'Blank rule',
  'popup.palette.searchPlaceholder': 'Search rule types and templates…',
  'popup.palette.noMatches': 'No matches for "{query}"',

  // ── Keyboard shortcuts overlay + registry descriptions ─────────────
  'popup.shortcuts.title': 'Keyboard Shortcuts',
  'popup.shortcuts.press': 'press',
  'popup.shortcuts.or': 'or',
  'popup.shortcuts.toClose': 'to close',
  'popup.shortcuts.groupNavigation': 'Navigation',
  'popup.shortcuts.groupActions': 'Actions',
  'popup.shortcuts.groupBrowser': 'Browser',
  'popup.shortcuts.groupTour': 'Tour Guide',
  'popup.shortcuts.openExtension': 'Open extension',
  'popup.shortcuts.customize': 'Customize extension shortcut ↗',
  'popup.shortcuts.toggleDebugMode': 'Toggle debug mode',
  'popup.shortcuts.addRule': 'Add new rule',
  'popup.shortcuts.openWorkspace': 'Open workspace',
  'popup.shortcuts.openSettings': 'Open settings',
  'popup.shortcuts.toggleSurface': 'Toggle popup / side panel',
  'popup.shortcuts.toggleRulesPause': 'Pause / resume all rules',
  'popup.shortcuts.cycleTheme': 'Cycle theme',
  'popup.shortcuts.toggleCompactMode': 'Compact mode',
  'popup.shortcuts.toggleShortcutsHelp': 'This panel',
  'popup.shortcuts.openTourGuide': 'Open tour guide',

  // ── Onboarding tour ────────────────────────────────────────────────
  'popup.tour.stepIndicator': 'Step {current} of {total}',
  'popup.tour.previous': 'Previous',
  'popup.tour.next': 'Next',
  'popup.tour.finish': 'Finish',
  'popup.tour.welcomeTitle': 'Welcome to Open Headers',
  'popup.tour.welcomeSubtitle': 'Intercept and modify HTTP traffic in real time.',
  'popup.tour.modify': 'Modify',
  'popup.tour.modifyDesc': 'Headers, cookies, auth tokens, CORS, payloads',
  'popup.tour.route': 'Route',
  'popup.tour.routeDesc': 'Redirect requests, block trackers, rewrite URLs',
  'popup.tour.debug': 'Debug',
  'popup.tour.debugDesc': 'Inspect live requests, inject scripts, override responses',
  'popup.tour.migrateSwitching': 'Switching from',
  'popup.tour.migrateOr': 'or',
  'popup.tour.migrateButton': 'Migrate from another tool',
  'popup.tour.workspaceTitle': 'Your Workspace',
  'popup.tour.workspaceSubtitle': 'The full editor — opens in its own tab.',
  'popup.tour.workspaceRequests': 'API Client',
  'popup.tour.workspaceRequestsHint': '— create, send, and save API requests',
  'popup.tour.workspaceWorkflows': 'Workflows',
  'popup.tour.workspaceWorkflowsHint': '— chain requests into automated runs',
  'popup.tour.workspaceEnvs': 'Environments & variables',
  'popup.tour.workspaceEnvsHint': '— plus imports, rules, and team sync',
  'popup.tour.devtoolsTitle': 'Debug Network in DevTools',
  'popup.tour.devtoolsTitleSafari': 'Debug Network in Web Inspector',
  'popup.tour.findThePrefixSafari': 'Find the',
  'popup.tour.findTheSuffixSafari': 'tab in Web Inspector:',
  'popup.tour.findThePrefix': 'Find the',
  'popup.tour.findTheSuffix': 'tab in DevTools:',
  'popup.tour.devtoolsHint': 'Click this button anytime for setup.',
  'popup.tour.shortcutsTitle': 'All Keyboard Shortcuts',
  'popup.tour.shortcutsSubtitle': 'The popup is fully keyboard-navigable.',
  'popup.tour.pressLabel': 'Press',
  'popup.tour.shortcutsHint': 'at any time to see every shortcut',
  'popup.tour.debugModeTitle': 'Debug Mode',
  'popup.tour.debugModeSubtitle': 'Full control over live browser traffic.',
  'popup.tour.debugModeReqRes': 'Requests & responses',
  'popup.tour.debugModeReqResHint': '— rewrite headers, bodies, and status codes live',
  'popup.tour.debugModeStreams': 'WebSockets & SSE',
  'popup.tour.debugModeStreamsHint': '— inspect and edit streamed messages',
  'popup.tour.debugModeScripts': 'Scripts & storage',
  'popup.tour.debugModeScriptsHint': '— inject scripts, inspect cookies & storage',
  'popup.tour.statusTitle': 'System Status',
  'popup.tour.statusSubtitle':
    'Click the dot for a health breakdown across Sync, Rules, Requests, Permissions, Secrets, and Live.',
  'popup.tour.statusGreen': 'Green',
  'popup.tour.statusGreenDesc': '— everything is healthy',
  'popup.tour.statusYellow': 'Yellow',
  'popup.tour.statusYellowDesc': '— a subsystem is reporting a warning',
  'popup.tour.statusRed': 'Red',
  'popup.tour.statusRedDesc': '— a subsystem has failed',
  'popup.tour.growTitle': 'Help Us Grow',
  'popup.tour.growSubtitle': 'Help us grow and reach more developers.',
  'popup.tour.starGithub': 'Give us a star on GitHub',
  'popup.tour.recommend': 'Recommend us to your friends & colleagues',
  'popup.tour.growHint': 'Find these anytime under the bell.',

  // ── DevTools feature bullets (tour step 4 + Debug Network panel) ───
  'popup.devtools.featureModify': 'Modify headers, requests & responses',
  'popup.devtools.featureTabs': 'Multi-tab request metadata panels',
  'popup.devtools.featureSearch': 'Advanced search & filter',
  'popup.devtools.featureDock': 'Drag & drop sidebar panels',
  'popup.devtools.addOverride': '+ Add/Override',

  // ── Debug Network panel ────────────────────────────────────────────
  'popup.debug.title': 'Debug Network',
  'popup.debug.step1': 'Open browser DevTools',
  // Safari's own wording — its inspector, its menu path, no internal-page scheme.
  'popup.debug.step1Safari': 'Open Web Inspector',
  'popup.debug.notSafari': 'Not the Start Page or an empty tab (extensions: blocked there).',
  'popup.debug.menuGlyphAriaSafari': 'Open the Develop menu → Show Web Inspector',
  'popup.debug.tabGlyphAriaSafari':
    'Web Inspector docked with Open Headers tab selected — sidebars, network list and multi-tab split panes',
  'popup.debug.menuGlyphDevelop': 'Develop',
  'popup.debug.menuGlyphShowWebInspector': 'Show Web Inspector',
  'popup.devtools.featureModifySafari': 'Modify request headers',
  'popup.debug.step1a': 'On a regular page e.g.',
  'popup.debug.notPrefix': 'Not',
  'popup.debug.notSuffix': 'or new tab (extensions: blocked there).',
  'popup.debug.onPlatform': 'on {platform}',
  'popup.debug.menuHintSafari':
    'Enable Develop first — Safari → Settings → Advanced → "Show features for web developers".',
  'popup.debug.clickThePrefix': 'Click the',
  'popup.debug.clickTheSuffix': 'tab',
  'popup.debug.overflowPrefix': 'Last tab — may hide in the',
  'popup.debug.overflowSuffix': 'overflow menu.',
  'popup.debug.step3': 'Super-charge your debugging',
  'popup.debug.menuGlyphAria': 'Open View menu → Developer → Developer Tools',
  'popup.debug.tabGlyphAria':
    'DevTools docked with Open Headers tab selected — sidebars, network list and multi-tab split panes',
  // Menu-glyph mock labels — the browser's own menu rows, which the
  // browser localizes, so the mock localizes with them.
  'popup.debug.menuGlyphDeveloper': 'Developer',
  'popup.debug.menuGlyphDeveloperTools': 'Developer Tools',
} as const satisfies Catalog;
