/**
 * Onboarding namespace — the page a new install opens on: a rail of four
 * steps beside one card. The words its sketches share with the product
 * (a tool window's name, Send, Enabled, a workflow's verbs) are quoted
 * from their own namespaces; only the page's own sentences live here.
 * Technical-plane vocabulary (methods, status lines, addresses, topics,
 * the rule's mark) stays literal in the components.
 */

import type { Catalog } from '../../types';

export const onboarding = {
  // ── Page ───────────────────────────────────────────────────────────
  'onboarding.title': 'Get started with Open Headers',
  'onboarding.next': 'Next',
  'onboarding.stepCount': 'Step {current} of {total}',

  // ── Rail ───────────────────────────────────────────────────────────
  'onboarding.rail.heading': 'Get started',
  'onboarding.rail.lead': 'Four short steps. Leave at any one.',
  'onboarding.rail.pin': 'Pin it to the toolbar',
  'onboarding.rail.allow': 'Allow it on websites',
  'onboarding.rail.workspace': 'The workspace',
  'onboarding.rail.skip': 'Skip to the workspace',
  'onboarding.rail.migrateAsk': 'Moving from Postman, Insomnia or Bruno?',

  // ── Step 1: pin ────────────────────────────────────────────────────
  'onboarding.pin.title': 'Keep Open Headers one click away',
  'onboarding.pin.text': 'The toolbar button opens the workspace and shows what is running on the page you are on.',
  'onboarding.pin.step1': 'Open the Extensions menu, the puzzle piece beside the address bar.',
  'onboarding.pin.step2': 'Press the pin beside Open Headers.',
  'onboarding.pin.pinned': 'Pinned to the toolbar',
  'onboarding.pin.notPinned': 'Not pinned yet',
  'onboarding.pin.menuTitle': 'Extensions',
  'onboarding.pin.menuManage': 'Manage extensions',
  'onboarding.pin.edge.menuManage': 'Manage Extensions',
  'onboarding.pin.firefox.step2': 'Press the three dots beside Open Headers.',
  'onboarding.pin.firefox.step3': 'Choose Pin to Toolbar.',
  'onboarding.pin.firefox.menuPin': 'Pin to Toolbar',
  'onboarding.pin.firefox.menuManageOne': 'Manage Extension',

  // ── Step 1 in Safari: allow it on websites ─────────────────────────
  'onboarding.allow.title': 'Let Open Headers work on your sites',
  'onboarding.allow.text':
    'Safari asks before an extension may read or change a site. Until you allow it, no rule runs there.',
  'onboarding.allow.step1': 'In the menu bar, choose Safari, then Settings, then Extensions, and pick Open Headers.',
  'onboarding.allow.step2': 'Press Always Allow on Every Website, then confirm it.',
  'onboarding.allow.allowed': 'Allowed on every website',
  'onboarding.allow.notAllowed': 'Not allowed yet',
  'onboarding.allow.windowTitle': 'Extensions',
  'onboarding.allow.editWebsites': 'Edit Websites…',
  'onboarding.allow.alwaysAllow': 'Always Allow on Every Website…',

  // ── Step 2: Browser Interceptor ────────────────────────────────────
  'onboarding.rules.title': 'Rules change what a page sends and gets back',
  'onboarding.rules.text': 'The DevTools panel lists every request of the tab and marks the ones a rule changed.',
  'onboarding.rules.before': 'Before',
  'onboarding.rules.turnOn': 'Turn the rule on',
  'onboarding.rules.turnOnFact': 'Every request this page sends now carries it',
  'onboarding.rules.after': 'After',
  'onboarding.rules.afterFact': 'Now reachable',
  'onboarding.rules.ruleName': 'Authorization for the API',
  'onboarding.rules.addReplace': 'Add / Replace',
  'onboarding.rules.urlPattern': 'URL Pattern',
  'onboarding.rules.create': 'Create my first rule',

  // ── Step 2, follow-up: Inspect this tab ────────────────────────────
  'onboarding.inspect.title': 'See every request of the tab, live',
  'onboarding.inspect.text':
    'Inspect this tab opens the Open Headers DevTools panel in a window of its own. The same panel is a tab inside ' +
    'the browser’s DevTools.',
  'onboarding.inspect.textInBrowser':
    'The Open Headers DevTools panel is a tab inside the browser’s developer tools. Inspect this tab shows how to ' +
    'open it.',
  'onboarding.inspect.where': 'In the popup, on the page you want to look at',
  'onboarding.inspect.footprint': '1 rule | 1 header modified',

  // ── Step 3: API Requests ───────────────────────────────────────────
  'onboarding.requests.title': 'Build and send requests of your own',
  'onboarding.requests.text': 'HTTP, SSE, GraphQL, gRPC, WebSocket, Socket.IO and MQTT requests, saved in collections.',
  'onboarding.requests.httpLabel': 'An HTTP request, sent',
  'onboarding.requests.mqttLabel': 'An MQTT session, live',
  'onboarding.requests.create': 'Create my first request',

  // ── Step 3, follow-up: Workflows ───────────────────────────────────
  'onboarding.workflows.title': 'Chain requests into a workflow',
  'onboarding.workflows.text':
    'A workflow runs saved requests as its steps, HTTP and MQTT together, by hand or on a schedule. What it ' +
    'captures, a rule can send.',
  'onboarding.workflows.name': 'Keep the token fresh',
  'onboarding.workflows.authorize': 'Authorize',
  'onboarding.workflows.exchangeCode': 'Exchange code',
  'onboarding.workflows.signInEvents': 'Sign-in events',
  'onboarding.workflows.captures': 'captures',

  // ── Step 4: the workspace ──────────────────────────────────────────
  'onboarding.workspace.title': 'It all lives in the workspace',
  'onboarding.workspace.text':
    'A tab of its own, with everything in it. The toolbar button opens it, or switches to it when it is already open.',

  // ── The sample the sketches draw ───────────────────────────────────
  'onboarding.sample.collection': 'Orders API',
  'onboarding.sample.login': 'Login',
  'onboarding.sample.profile': 'Read the profile',
  'onboarding.sample.orders': 'List the orders',
} as const satisfies Catalog;
