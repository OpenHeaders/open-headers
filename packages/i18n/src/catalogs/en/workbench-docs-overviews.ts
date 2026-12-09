/**
 * Workbench Docs panel — the Overview pages of API Requests and of
 * Workflows. The names a sentence quotes ({view}, {section}, {send} …)
 * are handed in from the keys the app itself draws them with, so a
 * page says them as the app does.
 */

import type { Catalog } from '../../types';

export const workbenchDocsOverviews = {
  // ── Both Overview pages ─────────────────────────────────────────────
  'workbench.docs.body.overview.more': 'More pages of this area are on their way.',

  // ── API Requests: Overview ──────────────────────────────────────────
  'workbench.docs.body.apiRequests.intro':
    '{view} is where you build a request yourself and send it. Requests are saved in the workspace, in collections ' +
    'and folders. A request is one of these kinds:',
  'workbench.docs.body.apiRequests.sidebarTitle': 'Requests in the sidebar',
  'workbench.docs.body.apiRequests.sidebar1':
    'The {view} view lists your collections under {section}. A collection holds folders and requests, and a request ' +
    'opens in a tab of its own.',
  'workbench.docs.body.apiRequests.sidebar2':
    'The + of the section offers “{newCollection}”, “{newRequest}” and “{importDoor}”.',
  'workbench.docs.body.apiRequests.sidebar3': 'The same view also holds {specs}, {mocks} and {packages}.',
  'workbench.docs.body.apiRequests.editor1':
    'An HTTP request is set up on the tabs of its editor. {send} sends it, and the response is shown in the same tab.',
  'workbench.docs.body.apiRequests.canTitle': 'What a request can do',
  'workbench.docs.body.apiRequests.canVariables':
    '— references in the URL, params, headers, auth fields and body are resolved when the request is sent.',
  'workbench.docs.body.apiRequests.canScripts':
    '— one script runs before the request is sent, another after its response.',
  'workbench.docs.body.apiRequests.canWorkflow': '— an HTTP or a GraphQL request can be a step of a workflow.',

  // ── Workflows: Overview ─────────────────────────────────────────────
  'workbench.docs.body.workflows.intro':
    'A workflow chains saved requests into steps. A step can capture a value from the response it gets; a later step ' +
    'can read that value, and a capture exposed as a live variable can be used anywhere a variable is accepted.',
  'workbench.docs.body.workflows.sidebarTitle': 'Workflows in the sidebar',
  'workbench.docs.body.workflows.sidebar1':
    'The {view} view lists your workflows, and its + starts a new one. In {requests}, “{createWorkflow}” on a ' +
    'collection or a folder makes a workflow from the requests you pick, one step each.',
  'workbench.docs.body.workflows.sidebar2':
    'A workflow opens in a tab: its steps drawn as a graph, and a panel that shows the step you select, or the whole ' +
    'workflow while none is selected.',
  'workbench.docs.body.workflows.steps1':
    'A step sends one saved request, HTTP or GraphQL. Each step has settings of its own:',
  'workbench.docs.body.workflows.stepsSession':
    'A step can also work on an MQTT connection: a {listen} step opens it and keeps it open until the run ends, a ' +
    '{send} step publishes a saved message, and a {wait} step waits for a message.',
  'workbench.docs.body.workflows.stepsReads':
    '— how a later step reads a capture, and how a capture becomes a live variable.',
  'workbench.docs.body.workflows.runs1':
    "{run}, at the top of the workflow's tab, runs the saved workflow in the active environment. The schedule beside " +
    'it runs the workflow again without you: “{interval}”, or before an expiry a step captured. “{manual}” leaves ' +
    'every run to you.',
  'workbench.docs.body.workflows.runs2': 'When a run fails nothing is published, and the last good values stay.',
  'workbench.docs.body.workflows.runs3': "The workflow's panel and the {status} window say how a run went:",
} as const satisfies Catalog;
