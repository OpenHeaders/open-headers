/**
 * Rule templates — prefilled rules organized into a folder tree per rule type.
 *
 * System templates mirror the user template storage model: each rule type
 * owns a tree of folders and templates (folders can nest). This lets the
 * RuleEditor render a consistent dropdown hierarchy for both the built-in
 * System Templates and user-saved User Templates.
 *
 * Every example is on one sample subject — notes, the subject of the spec
 * starters — and on `openheaders.com`, the one product host that answers.
 * A value that is a secret or changes by environment is a variable
 * reference; a rule holding an unresolved reference stays off the wire.
 *
 * Each leaf template contains:
 *   - key: stable id referenced from tab state / template lookups
 *   - icon: two-tone icon key, from the set a user template picks from
 *   - nameKey: display-name message key
 *   - descriptionKey: what it does (shown under the selector)
 *   - conditions: prefilled RuleCondition[]
 *   - formValues: prefilled form field values (not the action object)
 */

import type { RuleCondition } from '@openheaders/core/types';
import type { MessageKey } from '@openheaders/i18n';

export interface RuleTemplate {
  key: string;
  /** Key into `TWO_TONE_ICON_MAP`. */
  icon: string;
  nameKey: MessageKey;
  descriptionKey: MessageKey;
  conditions: RuleCondition[];
  /** Form field values to set (not the action object — these are form fields). */
  formValues: Record<string, unknown>;
}

// ── System template tree ────────────────────────────────────────
//
// A folder has a stable key + display-name message key + children
// (folders or templates). A template node wraps a RuleTemplate.
// `kind` is the discriminator used when rendering.

export interface SystemTemplateFolder {
  kind: 'folder';
  /** Stable id — menu/tree keys derive from this, never from the
   *  (localized) display name. */
  key: string;
  nameKey: MessageKey;
  children: SystemTemplateNode[];
}

export interface SystemTemplateLeaf {
  kind: 'template';
  template: RuleTemplate;
}

export type SystemTemplateNode = SystemTemplateFolder | SystemTemplateLeaf;

/** Convenience constructor — less visual noise in the tree below. */
const t = (template: RuleTemplate): SystemTemplateLeaf => ({ kind: 'template', template });
const f = (key: string, nameKey: MessageKey, children: SystemTemplateNode[]): SystemTemplateFolder => ({
  kind: 'folder',
  key,
  nameKey,
  children,
});

// ── Sample values shared by the examples ────────────────────────

const SITE = 'openheaders.com';
const NOTES_URL = `*://${SITE}/api/notes`;
const GRAPHQL_URL = `*://${SITE}/graphql`;

const NOTE_CREATED_EVENT =
  '{"change":"created","note":{"id":"note_1","title":"Release checklist","tags":["release"]},"sequence":1}';
const NOTE_UPDATED_EVENT =
  '{"change":"updated","note":{"id":"note_1","title":"Release checklist (edited)","tags":["release"]},"sequence":2}';

// ── Header templates ────────────────────────────────────────────

const HEADER_TREE: SystemTemplateNode[] = [
  f('authentication', 'shared.ruleTemplates.folder.authentication', [
    t({
      key: 'live-bearer',
      icon: 'ThunderboltTwoTone',
      nameKey: 'shared.ruleTemplates.liveBearer.name',
      descriptionKey: 'shared.ruleTemplates.liveBearer.description',
      conditions: [{ uid: 'sct00001', type: 'request-domains', values: [SITE] }],
      formValues: {
        requestHeaders: [
          {
            uid: 'shm00001',
            operation: 'override',
            headerName: 'Authorization',
            value: 'Bearer {{live.accessToken}}',
          },
        ],
        responseHeaders: [],
      },
    }),
    t({
      key: 'api-auth',
      icon: 'LockTwoTone',
      nameKey: 'shared.ruleTemplates.apiAuth.name',
      descriptionKey: 'shared.ruleTemplates.apiAuth.description',
      conditions: [{ uid: 'sct00002', type: 'request-domains', values: [SITE] }],
      formValues: {
        requestHeaders: [
          { uid: 'shm00002', operation: 'override', headerName: 'X-API-Key', value: '{{vault.API_KEY}}' },
        ],
        responseHeaders: [],
      },
    }),
  ]),
  f('classics', 'shared.ruleTemplates.folder.classics', [
    t({
      key: 'cors-bypass',
      icon: 'UnlockTwoTone',
      nameKey: 'shared.ruleTemplates.corsBypass.name',
      descriptionKey: 'shared.ruleTemplates.corsBypass.description',
      conditions: [{ uid: 'sct00003', type: 'request-domains', values: [SITE] }],
      formValues: {
        requestHeaders: [],
        responseHeaders: [
          { uid: 'shm00003', operation: 'override', headerName: 'Access-Control-Allow-Origin', value: '*' },
          {
            uid: 'shm00004',
            operation: 'override',
            headerName: 'Access-Control-Allow-Methods',
            value: 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
          },
          { uid: 'shm00005', operation: 'override', headerName: 'Access-Control-Allow-Headers', value: '*' },
        ],
      },
    }),
    t({
      key: 'remove-csp',
      icon: 'SafetyCertificateTwoTone',
      nameKey: 'shared.ruleTemplates.removeCsp.name',
      descriptionKey: 'shared.ruleTemplates.removeCsp.description',
      conditions: [{ uid: 'sct00004', type: 'request-domains', values: [SITE] }],
      formValues: {
        requestHeaders: [],
        responseHeaders: [
          { uid: 'shm00006', operation: 'remove', headerName: 'Content-Security-Policy' },
          { uid: 'shm00007', operation: 'remove', headerName: 'Content-Security-Policy-Report-Only' },
        ],
      },
    }),
  ]),
  f('development', 'shared.ruleTemplates.folder.development', [
    t({
      key: 'env-header',
      icon: 'TagTwoTone',
      nameKey: 'shared.ruleTemplates.envHeader.name',
      descriptionKey: 'shared.ruleTemplates.envHeader.description',
      conditions: [{ uid: 'sct00005', type: 'request-domains', values: [SITE] }],
      formValues: {
        requestHeaders: [{ uid: 'shm00008', operation: 'override', headerName: 'X-Tenant', value: '{{env.TENANT}}' }],
        responseHeaders: [],
      },
    }),
    t({
      key: 'no-cache',
      icon: 'ExperimentTwoTone',
      nameKey: 'shared.ruleTemplates.noCache.name',
      descriptionKey: 'shared.ruleTemplates.noCache.description',
      conditions: [{ uid: 'sct00006', type: 'request-domains', values: [SITE] }],
      formValues: {
        requestHeaders: [{ uid: 'shm00009', operation: 'override', headerName: 'Cache-Control', value: 'no-cache' }],
        responseHeaders: [{ uid: 'shm00010', operation: 'override', headerName: 'Cache-Control', value: 'no-store' }],
      },
    }),
    t({
      key: 'custom-ua',
      icon: 'MobileTwoTone',
      nameKey: 'shared.ruleTemplates.customUa.name',
      descriptionKey: 'shared.ruleTemplates.customUa.description',
      conditions: [{ uid: 'sct00007', type: 'request-domains', values: [SITE] }],
      formValues: {
        requestHeaders: [
          {
            uid: 'shm00011',
            operation: 'override',
            headerName: 'User-Agent',
            value:
              'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Mobile Safari/537.36',
          },
        ],
        responseHeaders: [],
      },
    }),
  ]),
];

// ── Request-body templates ──────────────────────────────────────

const REQUEST_BODY_TREE: SystemTemplateNode[] = [
  t({
    key: 'rest-body-override',
    icon: 'FileTextTwoTone',
    nameKey: 'shared.ruleTemplates.restBodyOverride.name',
    descriptionKey: 'shared.ruleTemplates.restBodyOverride.description',
    conditions: [{ uid: 'sct00008', type: 'url-filter', values: [NOTES_URL] }],
    formValues: {
      requestResourceType: 'rest',
      requestBodyType: 'static',
      requestStaticBody: `{
  "title": "Release checklist",
  "body": "Tag the build, then publish.",
  "tags": ["release"]
}`,
    },
  }),
  t({
    key: 'graphql-override',
    icon: 'PushpinTwoTone',
    nameKey: 'shared.ruleTemplates.graphqlOverride.name',
    descriptionKey: 'shared.ruleTemplates.graphqlOverride.description',
    conditions: [{ uid: 'sct00009', type: 'url-filter', values: [GRAPHQL_URL] }],
    formValues: {
      requestResourceType: 'graphql',
      requestBodyType: 'static',
      requestStaticBody: `{
  "query": "mutation CreateNote($input: NoteInput!) { createNote(input: $input) { id title } }",
  "operationName": "CreateNote",
  "variables": {
    "input": {
      "title": "Release checklist",
      "body": "Tag the build, then publish.",
      "tags": ["release"],
      "authorId": "user_1"
    }
  }
}`,
      requestGraphqlKey: 'operationName',
      requestGraphqlOperator: 'Equals',
      requestGraphqlValue: 'CreateNote',
    },
  }),
  t({
    key: 'body-add-field',
    icon: 'PlusSquareTwoTone',
    nameKey: 'shared.ruleTemplates.bodyAddField.name',
    descriptionKey: 'shared.ruleTemplates.bodyAddField.description',
    conditions: [{ uid: 'sct00010', type: 'url-filter', values: [NOTES_URL] }],
    formValues: {
      requestResourceType: 'rest',
      requestBodyType: 'dynamic',
      requestDynamicBody: `function modifyRequestBody(args) {
  const { method, body, bodyAsJson } = args;
  // Anything that is not a JSON POST goes out as the page wrote it
  if (method.toUpperCase() !== 'POST' || !bodyAsJson) return body;

  bodyAsJson.draft = true;
  return JSON.stringify(bodyAsJson);
}`,
    },
  }),
];

// ── Response (Modify Response) templates ─────────────────────────

const RESPONSE_TREE: SystemTemplateNode[] = [
  f('mocks', 'shared.ruleTemplates.folder.mocks', [
    t({
      key: 'mock-200',
      icon: 'DatabaseTwoTone',
      nameKey: 'shared.ruleTemplates.mock200.name',
      descriptionKey: 'shared.ruleTemplates.mock200.description',
      conditions: [{ uid: 'sct00011', type: 'url-filter', values: [NOTES_URL] }],
      formValues: {
        responseSource: 'mock',
        responseResourceType: 'rest',
        responseStatusCode: 200,
        responseContentType: 'application/json',
        responseBodyType: 'static',
        responseStaticBody: `[
  {
    "id": "note_1",
    "title": "Release checklist",
    "body": "Tag the build, then publish.",
    "tags": ["release"],
    "createdAt": "2026-01-15T09:30:00Z"
  }
]`,
      },
    }),
    t({
      key: 'mock-empty',
      icon: 'FileTwoTone',
      nameKey: 'shared.ruleTemplates.mockEmpty.name',
      descriptionKey: 'shared.ruleTemplates.mockEmpty.description',
      conditions: [{ uid: 'sct00012', type: 'url-filter', values: [NOTES_URL] }],
      formValues: {
        responseSource: 'mock',
        responseResourceType: 'rest',
        responseStatusCode: 200,
        responseContentType: 'application/json',
        responseBodyType: 'static',
        responseStaticBody: '[]',
      },
    }),
    t({
      key: 'mock-graphql',
      icon: 'ApiTwoTone',
      nameKey: 'shared.ruleTemplates.mockGraphql.name',
      descriptionKey: 'shared.ruleTemplates.mockGraphql.description',
      conditions: [{ uid: 'sct00013', type: 'url-filter', values: [GRAPHQL_URL] }],
      formValues: {
        responseSource: 'mock',
        responseResourceType: 'graphql',
        responseStatusCode: 200,
        responseContentType: 'application/json',
        responseBodyType: 'static',
        responseStaticBody: `{
  "data": {
    "viewer": {
      "id": "user_1",
      "name": "John Doe",
      "notes": [
        {
          "id": "note_1",
          "title": "Release checklist",
          "body": "Tag the build, then publish."
        }
      ]
    }
  }
}`,
        responseGraphqlKey: 'operationName',
        responseGraphqlOperator: 'Equals',
        responseGraphqlValue: 'ViewerNotes',
      },
    }),
  ]),
  f('errors', 'shared.ruleTemplates.folder.errors', [
    t({
      key: 'mock-401',
      icon: 'CloseCircleTwoTone',
      nameKey: 'shared.ruleTemplates.mock401.name',
      descriptionKey: 'shared.ruleTemplates.mock401.description',
      conditions: [{ uid: 'sct00014', type: 'url-filter', values: [NOTES_URL] }],
      formValues: {
        responseSource: 'mock',
        responseResourceType: 'rest',
        responseStatusCode: 401,
        responseContentType: 'application/json',
        responseBodyType: 'static',
        responseStaticBody: '{\n  "message": "Sign in to continue"\n}',
      },
    }),
    t({
      key: 'mock-429',
      icon: 'HourglassTwoTone',
      nameKey: 'shared.ruleTemplates.mock429.name',
      descriptionKey: 'shared.ruleTemplates.mock429.description',
      conditions: [{ uid: 'sct00015', type: 'url-filter', values: [NOTES_URL] }],
      formValues: {
        responseSource: 'mock',
        responseResourceType: 'rest',
        responseStatusCode: 429,
        responseContentType: 'application/json',
        responseHeaderRows: [{ name: 'Retry-After', value: '30' }],
        responseBodyType: 'static',
        responseStaticBody: '{\n  "message": "Too many requests"\n}',
      },
    }),
    t({
      key: 'mock-500',
      icon: 'FireTwoTone',
      nameKey: 'shared.ruleTemplates.mock500.name',
      descriptionKey: 'shared.ruleTemplates.mock500.description',
      conditions: [{ uid: 'sct00016', type: 'url-filter', values: [NOTES_URL] }],
      formValues: {
        responseSource: 'mock',
        responseResourceType: 'rest',
        responseStatusCode: 500,
        responseContentType: 'application/json',
        responseBodyType: 'static',
        responseStaticBody: '{\n  "message": "Something went wrong"\n}',
      },
    }),
  ]),
  f('real-responses', 'shared.ruleTemplates.folder.realResponses', [
    t({
      key: 'mock-dynamic',
      icon: 'EditTwoTone',
      nameKey: 'shared.ruleTemplates.mockDynamic.name',
      descriptionKey: 'shared.ruleTemplates.mockDynamic.description',
      conditions: [{ uid: 'sct00017', type: 'url-filter', values: [`${NOTES_URL}/`] }],
      formValues: {
        responseSource: 'network',
        responseResourceType: 'rest',
        responseStatusCode: 0,
        responseBodyType: 'dynamic',
        responseDynamicBody: `function modifyResponse(args) {
  const { response, responseJSON } = args;
  // Not a note: the page gets the response as the server sent it
  if (!responseJSON || typeof responseJSON.title !== 'string') return response;

  responseJSON.title = responseJSON.title + ' (edited)';
  return JSON.stringify(responseJSON);
}`,
      },
    }),
    t({
      key: 'mock-dynamic-graphql',
      icon: 'ExclamationCircleTwoTone',
      nameKey: 'shared.ruleTemplates.mockDynamicGraphql.name',
      descriptionKey: 'shared.ruleTemplates.mockDynamicGraphql.description',
      conditions: [{ uid: 'sct00018', type: 'url-filter', values: [GRAPHQL_URL] }],
      formValues: {
        responseSource: 'network',
        responseResourceType: 'graphql',
        responseStatusCode: 0,
        responseBodyType: 'dynamic',
        responseGraphqlKey: 'operationName',
        responseGraphqlOperator: 'Equals',
        responseGraphqlValue: 'ViewerNotes',
        responseDynamicBody: `function modifyResponse(args) {
  const { response, responseJSON } = args;
  const note = responseJSON?.data?.viewer?.notes?.[0];
  // No note in the answer: the page gets it as the server sent it
  if (!note) return response;

  note.body = null;
  responseJSON.errors = [{ message: 'Could not load the body', path: ['viewer', 'notes', 0, 'body'] }];
  return JSON.stringify(responseJSON);
}`,
      },
    }),
  ]),
];

// ── Query Param templates ───────────────────────────────────────

const QUERY_PARAM_TREE: SystemTemplateNode[] = [
  t({
    key: 'add-debug',
    icon: 'BugTwoTone',
    nameKey: 'shared.ruleTemplates.addDebug.name',
    descriptionKey: 'shared.ruleTemplates.addDebug.description',
    conditions: [{ uid: 'sct00019', type: 'url-filter', values: [`*://${SITE}/api/*`] }],
    formValues: { queryParams: [{ uid: 'sqp00001', param: 'debug', value: 'true', operation: 'add' }] },
  }),
  t({
    key: 'feature-flag',
    icon: 'FlagTwoTone',
    nameKey: 'shared.ruleTemplates.featureFlag.name',
    descriptionKey: 'shared.ruleTemplates.featureFlag.description',
    conditions: [
      { uid: 'sct00020', type: 'request-domains', values: [SITE] },
      { uid: 'sct00021', type: 'resource-types', values: ['page'] },
    ],
    formValues: { queryParams: [{ uid: 'sqp00002', param: 'feature', value: 'new-editor', operation: 'add' }] },
  }),
];

// ── Inject templates ────────────────────────────────────────────

const INJECT_TREE: SystemTemplateNode[] = [
  t({
    key: 'env-ribbon',
    icon: 'HighlightTwoTone',
    nameKey: 'shared.ruleTemplates.envRibbon.name',
    descriptionKey: 'shared.ruleTemplates.envRibbon.description',
    conditions: [{ uid: 'sct00022', type: 'request-domains', values: [SITE] }],
    formValues: {
      injectType: 'css',
      injectSource: 'code',
      injectPosition: 'head',
      injectCode: `body::before {
  content: "STAGING";
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 2147483647;
  padding: 2px 0;
  background: #d4380d;
  color: #fff;
  font: 600 11px/1.4 system-ui, sans-serif;
  letter-spacing: 0.12em;
  text-align: center;
  pointer-events: none;
}`,
    },
  }),
  t({
    key: 'seed-flags',
    icon: 'ControlTwoTone',
    nameKey: 'shared.ruleTemplates.seedFlags.name',
    descriptionKey: 'shared.ruleTemplates.seedFlags.description',
    conditions: [{ uid: 'sct00023', type: 'request-domains', values: [SITE] }],
    formValues: {
      injectType: 'script',
      injectSource: 'code',
      injectPosition: 'head',
      injectCode: `// Runs before the page's own scripts, so the app finds the flags on its first read
const flags = { newEditor: true, sharedNotes: false };
localStorage.setItem('featureFlags', JSON.stringify(flags));`,
    },
  }),
  t({
    key: 'console-logger',
    icon: 'CodeTwoTone',
    nameKey: 'shared.ruleTemplates.consoleLogger.name',
    descriptionKey: 'shared.ruleTemplates.consoleLogger.description',
    conditions: [{ uid: 'sct00024', type: 'request-domains', values: [SITE] }],
    formValues: {
      injectType: 'script',
      injectSource: 'code',
      injectPosition: 'head',
      injectCode: `const pageFetch = window.fetch;
window.fetch = function (input, init) {
  const url = input instanceof Request ? input.url : String(input);
  const method = init?.method ?? (input instanceof Request ? input.method : 'GET');
  console.log('[fetch]', method, url);
  return pageFetch.call(this, input, init);
};`,
    },
  }),
];

// ── WebSocket templates ─────────────────────────────────────────

const WS_URL = `wss://${SITE}/notes/events`;

const WS_TREE: SystemTemplateNode[] = [
  t({
    key: 'ws-inject-open',
    icon: 'MessageTwoTone',
    nameKey: 'shared.ruleTemplates.wsInjectOpen.name',
    descriptionKey: 'shared.ruleTemplates.wsInjectOpen.description',
    conditions: [{ uid: 'sct00025', type: 'url-filter', values: [WS_URL] }],
    formValues: {
      wsOperation: 'inject',
      wsDirection: 'receive',
      wsFilterType: 'none',
      wsFilterValue: '',
      wsInjectTrigger: 'open',
      wsPayload: NOTE_CREATED_EVENT,
    },
  }),
  t({
    key: 'ws-rewrite',
    icon: 'InteractionTwoTone',
    nameKey: 'shared.ruleTemplates.wsRewrite.name',
    descriptionKey: 'shared.ruleTemplates.wsRewrite.description',
    conditions: [{ uid: 'sct00026', type: 'url-filter', values: [WS_URL] }],
    formValues: {
      wsOperation: 'modify',
      wsDirection: 'receive',
      wsFilterType: 'contains',
      wsFilterValue: '"change":"updated"',
      wsInjectTrigger: 'open',
      wsPayload: NOTE_UPDATED_EVENT,
    },
  }),
  t({
    key: 'ws-drop',
    icon: 'FilterTwoTone',
    nameKey: 'shared.ruleTemplates.wsDrop.name',
    descriptionKey: 'shared.ruleTemplates.wsDrop.description',
    conditions: [{ uid: 'sct00027', type: 'url-filter', values: [WS_URL] }],
    formValues: {
      wsOperation: 'drop',
      wsDirection: 'receive',
      wsFilterType: 'contains',
      wsFilterValue: 'heartbeat',
      wsInjectTrigger: 'open',
      wsPayload: '',
    },
  }),
];

// ── Server-sent event templates ─────────────────────────────────

const SSE_URL = `*://${SITE}/notes/stream`;

const SSE_TREE: SystemTemplateNode[] = [
  t({
    key: 'sse-inject-open',
    icon: 'NotificationTwoTone',
    nameKey: 'shared.ruleTemplates.sseInjectOpen.name',
    descriptionKey: 'shared.ruleTemplates.sseInjectOpen.description',
    conditions: [{ uid: 'sct00028', type: 'url-filter', values: [SSE_URL] }],
    formValues: {
      sseOperation: 'inject',
      sseEventName: 'notification',
      sseFilterType: 'none',
      sseFilterValue: '',
      sseInjectTrigger: 'open',
      ssePayload: '{"noteId":"note_1","message":"Release checklist was shared with you"}',
    },
  }),
  t({
    key: 'sse-rewrite',
    icon: 'DiffTwoTone',
    nameKey: 'shared.ruleTemplates.sseRewrite.name',
    descriptionKey: 'shared.ruleTemplates.sseRewrite.description',
    conditions: [{ uid: 'sct00029', type: 'url-filter', values: [SSE_URL] }],
    formValues: {
      sseOperation: 'modify',
      sseEventName: 'update',
      sseFilterType: 'none',
      sseFilterValue: '',
      sseInjectTrigger: 'open',
      ssePayload: NOTE_UPDATED_EVENT,
    },
  }),
];

// ── Block templates ─────────────────────────────────────────────

const BLOCK_TREE: SystemTemplateNode[] = [
  t({
    key: 'block-trackers',
    icon: 'EyeInvisibleTwoTone',
    nameKey: 'shared.ruleTemplates.blockTrackers.name',
    descriptionKey: 'shared.ruleTemplates.blockTrackers.description',
    conditions: [
      { uid: 'sct00030', type: 'request-domains', values: ['google-analytics.com', 'googletagmanager.com'] },
      { uid: 'sct00031', type: 'resource-types', values: ['script', 'xhr'] },
    ],
    formValues: {},
  }),
  t({
    key: 'block-dependency',
    icon: 'StopTwoTone',
    nameKey: 'shared.ruleTemplates.blockDependency.name',
    descriptionKey: 'shared.ruleTemplates.blockDependency.description',
    conditions: [
      { uid: 'sct00032', type: 'request-domains', values: ['cdn.jsdelivr.net'] },
      { uid: 'sct00033', type: 'resource-types', values: ['script'] },
    ],
    formValues: {},
  }),
];

// ── Redirect templates ──────────────────────────────────────────

const REDIRECT_TREE: SystemTemplateNode[] = [
  t({
    key: 'redirect-domain',
    icon: 'BuildTwoTone',
    nameKey: 'shared.ruleTemplates.redirectDomain.name',
    descriptionKey: 'shared.ruleTemplates.redirectDomain.description',
    conditions: [{ uid: 'sct00034', type: 'url-regex', values: ['^https://openheaders\\.com/assets/(.*)$'] }],
    formValues: { redirectTo: 'http://localhost:5173/assets/\\1' },
  }),
  t({
    key: 'redirect-env',
    icon: 'CompassTwoTone',
    nameKey: 'shared.ruleTemplates.redirectEnv.name',
    descriptionKey: 'shared.ruleTemplates.redirectEnv.description',
    conditions: [{ uid: 'sct00035', type: 'url-regex', values: ['^https://openheaders\\.com/api/(.*)$'] }],
    formValues: { redirectTo: '{{env.API_URL}}/\\1' },
  }),
];

// ── Delay templates ─────────────────────────────────────────────

const DELAY_TREE: SystemTemplateNode[] = [
  t({
    key: 'slow-api',
    icon: 'ClockCircleTwoTone',
    nameKey: 'shared.ruleTemplates.slowApi.name',
    descriptionKey: 'shared.ruleTemplates.slowApi.description',
    conditions: [{ uid: 'sct00036', type: 'url-filter', values: [`*://${SITE}/api/*`] }],
    formValues: { delayMs: 2000 },
  }),
];

// ── Auth templates ──────────────────────────────────────────────

const AUTH_TREE: SystemTemplateNode[] = [
  t({
    key: 'auth-staging',
    icon: 'IdcardTwoTone',
    nameKey: 'shared.ruleTemplates.authStaging.name',
    descriptionKey: 'shared.ruleTemplates.authStaging.description',
    conditions: [{ uid: 'sct00037', type: 'request-domains', values: [SITE] }],
    formValues: { authUsername: '{{env.STAGING_USER}}', authPassword: '{{vault.STAGING_PW}}' },
  }),
];

// ── Tree + flat lookup by rule type ─────────────────────────────

/** Source of truth: folder tree of system templates per rule type, in
 *  the rule-type menus' order. */
export const SYSTEM_TEMPLATE_TREE_BY_TYPE: Record<string, SystemTemplateNode[]> = {
  header: HEADER_TREE,
  'request-body': REQUEST_BODY_TREE,
  response: RESPONSE_TREE,
  'query-param': QUERY_PARAM_TREE,
  inject: INJECT_TREE,
  ws: WS_TREE,
  sse: SSE_TREE,
  block: BLOCK_TREE,
  redirect: REDIRECT_TREE,
  delay: DELAY_TREE,
  auth: AUTH_TREE,
};

/** Walk a system template tree and return a flat list of all templates. */
export function flattenSystemTemplates(nodes: SystemTemplateNode[]): RuleTemplate[] {
  const out: RuleTemplate[] = [];
  for (const node of nodes) {
    if (node.kind === 'folder') {
      out.push(...flattenSystemTemplates(node.children));
    } else {
      out.push(node.template);
    }
  }
  return out;
}

/** Flat lookup — preserved for callers that look up templates by key. */
export const TEMPLATES_BY_TYPE: Record<string, RuleTemplate[]> = Object.fromEntries(
  Object.entries(SYSTEM_TEMPLATE_TREE_BY_TYPE).map(([type, tree]) => [type, flattenSystemTemplates(tree)]),
);
