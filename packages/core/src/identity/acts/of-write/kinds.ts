/**
 * The table a kind — how a write to each kind a workspace syncs is
 * judged (the Permissions plan, section 5). A kind added to the sync
 * engine gets its row here; one with no row is judged as a plain write
 * to its workspace.
 */

import { ACTIVE_WORKSPACE_ENTITY_TYPE } from '../../../sync/mutators/active-workspace/types';
import { COLLECTION_ENTITY_TYPE } from '../../../sync/mutators/collection/types';
import { ENVIRONMENT_ENTITY_TYPE } from '../../../sync/mutators/environment/types';
import { EXTENSION_WORKSPACE_ENTITY_TYPE } from '../../../sync/mutators/extension-workspace/types';
import { FILES_ENTITY_TYPE, FILES_REFS_PATH } from '../../../sync/mutators/files/types';
import { FOLDER_ENTITY_TYPE } from '../../../sync/mutators/folder/types';
import { GRAPHQL_REQUEST_ENTITY_TYPE } from '../../../sync/mutators/graphql-request/types';
import { GRPC_REQUEST_ENTITY_TYPE } from '../../../sync/mutators/grpc-request/types';
import { GRPC_RESPONSE_EXAMPLE_ENTITY_TYPE } from '../../../sync/mutators/grpc-response-example/types';
import { LAYOUT_STATE_ENTITY_TYPE } from '../../../sync/mutators/layout-state/types';
import { LIVE_FALLBACK_PRIORITY_ENTITY_TYPE } from '../../../sync/mutators/live-fallback-priority/types';
import { LIVE_VALUE_ENTITY_TYPE } from '../../../sync/mutators/live-value/types';
import { LIVE_VARIABLE_ENTITY_TYPE } from '../../../sync/mutators/live-variable/types';
import { LIVE_WORKFLOW_ENTITY_TYPE } from '../../../sync/mutators/live-workflow/types';
import { MOCK_ENTITY_TYPE } from '../../../sync/mutators/mock/types';
import { MQTT_REQUEST_ENTITY_TYPE } from '../../../sync/mutators/mqtt-request/types';
import { MQTT_RESPONSE_EXAMPLE_ENTITY_TYPE } from '../../../sync/mutators/mqtt-response-example/types';
import { NOT_ACCEPTED_ENTITY_TYPE } from '../../../sync/mutators/not-accepted/types';
import { OAUTH_BUNDLE_ENTITY_TYPE } from '../../../sync/mutators/oauth-bundle/types';
import { PAUSE_MARKERS_ENTITY_TYPE } from '../../../sync/mutators/pause-markers/types';
import { PEOPLE_ENTITY_TYPE } from '../../../sync/mutators/people/types';
import { REQUEST_ENTITY_TYPE } from '../../../sync/mutators/request/types';
import { REQUEST_COLLECTION_ENTITY_TYPE } from '../../../sync/mutators/request-collection/types';
import { REQUEST_FOLDER_ENTITY_TYPE } from '../../../sync/mutators/request-folder/types';
import { RESPONSE_EXAMPLE_ENTITY_TYPE } from '../../../sync/mutators/response-example/types';
import { RULE_ENTITY_TYPE } from '../../../sync/mutators/rule/types';
import { SCRIPT_PACKAGE_ENTITY_TYPE } from '../../../sync/mutators/script-package/types';
import { SNAPSHOT_WATERMARK_ENTITY_TYPE } from '../../../sync/mutators/snapshot-watermark/types';
import { SPEC_ENTITY_TYPE } from '../../../sync/mutators/spec/types';
import { SPEC_RULES_ENTITY_TYPE } from '../../../sync/mutators/spec-rules/types';
import { TEMPLATE_ENTITY_TYPE } from '../../../sync/mutators/template/types';
import { TEMPLATE_COLLECTION_ENTITY_TYPE } from '../../../sync/mutators/template-collection/types';
import { TEMPLATE_FOLDER_ENTITY_TYPE } from '../../../sync/mutators/template-folder/types';
import { TRUSTED_ROOTS_ENTITY_TYPE } from '../../../sync/mutators/trusted-roots/types';
import { VAULT_ENTITY_TYPE } from '../../../sync/mutators/vault/types';
import { WEBSOCKET_REQUEST_ENTITY_TYPE } from '../../../sync/mutators/websocket-request/types';
import {
  WORKSPACE_ROOTS_ENTITY_TYPE,
  WORKSPACE_ROOTS_REQUEST_COLLECTIONS_PATH,
  WORKSPACE_ROOTS_RULE_COLLECTIONS_PATH,
  WORKSPACE_ROOTS_TEMPLATE_COLLECTIONS_PATH,
} from '../../../sync/mutators/workspace-roots/types';
import { WORKSPACE_VARIABLES_ENTITY_TYPE } from '../../../sync/mutators/workspace-variables/types';
import { WS_RESPONSE_EXAMPLE_ENTITY_TYPE } from '../../../sync/mutators/ws-response-example/types';
import type { WorkspaceAct } from '../names';

/** A thing of the table that is created, updated and deleted. */
export type LivedThing =
  | 'rule'
  | 'request'
  | 'template'
  | 'environment'
  | 'workflow'
  | 'mock'
  | 'spec'
  | 'script'
  | 'file';

export type KindRow =
  /** An entity with a life of its own: its create, its delete, and an update for every other write. */
  | { readonly judged: 'as-a-thing'; readonly thing: LivedThing }
  /** A record that is part of a thing: every write to it is one act. */
  | { readonly judged: 'as-one-act'; readonly act: WorkspaceAct }
  /** A record whose set members are the things themselves. */
  | { readonly judged: 'by-member'; readonly thing: LivedThing; readonly membersPath: string }
  /** A record of ordered sets, each another thing's. */
  | { readonly judged: 'by-set'; readonly actBySetPath: ReadonlyMap<string, WorkspaceAct> }
  | { readonly judged: 'as-the-workspace-list' }
  | { readonly judged: 'outside-the-table' }
  /** A record the server writes by itself: no act of the table is asked, since no person may write it. */
  | { readonly judged: 'server-alone' };

const a = (thing: LivedThing): KindRow => ({ judged: 'as-a-thing', thing });
const always = (act: WorkspaceAct): KindRow => ({ judged: 'as-one-act', act });
const OUTSIDE: KindRow = { judged: 'outside-the-table' };
const THE_SERVERS: KindRow = { judged: 'server-alone' };

const ROW_BY_KIND: ReadonlyMap<string, KindRow> = new Map<string, KindRow>([
  [RULE_ENTITY_TYPE, a('rule')],
  [COLLECTION_ENTITY_TYPE, a('rule')],
  [FOLDER_ENTITY_TYPE, a('rule')],
  [PAUSE_MARKERS_ENTITY_TYPE, always('rule:pause')],

  [REQUEST_ENTITY_TYPE, a('request')],
  [GRPC_REQUEST_ENTITY_TYPE, a('request')],
  [WEBSOCKET_REQUEST_ENTITY_TYPE, a('request')],
  [MQTT_REQUEST_ENTITY_TYPE, a('request')],
  [GRAPHQL_REQUEST_ENTITY_TYPE, a('request')],
  [REQUEST_COLLECTION_ENTITY_TYPE, a('request')],
  [REQUEST_FOLDER_ENTITY_TYPE, a('request')],
  [RESPONSE_EXAMPLE_ENTITY_TYPE, a('request')],
  [GRPC_RESPONSE_EXAMPLE_ENTITY_TYPE, a('request')],
  [WS_RESPONSE_EXAMPLE_ENTITY_TYPE, a('request')],
  [MQTT_RESPONSE_EXAMPLE_ENTITY_TYPE, a('request')],
  // A token is fetched and refreshed so that a request can be sent.
  [OAUTH_BUNDLE_ENTITY_TYPE, always('request:run')],

  [TEMPLATE_ENTITY_TYPE, a('template')],
  [TEMPLATE_COLLECTION_ENTITY_TYPE, a('template')],
  [TEMPLATE_FOLDER_ENTITY_TYPE, a('template')],

  [ENVIRONMENT_ENTITY_TYPE, a('environment')],
  [WORKSPACE_VARIABLES_ENTITY_TYPE, always('environment:update')],

  [LIVE_WORKFLOW_ENTITY_TYPE, a('workflow')],
  [LIVE_VARIABLE_ENTITY_TYPE, a('workflow')],
  // What a run leaves behind: its captured value, and which host refreshes while the server is away.
  [LIVE_VALUE_ENTITY_TYPE, always('workflow:run')],
  [LIVE_FALLBACK_PRIORITY_ENTITY_TYPE, always('workflow:run')],

  [MOCK_ENTITY_TYPE, a('mock')],
  [SPEC_ENTITY_TYPE, a('spec')],
  // The rules every spec of the workspace is checked against.
  [SPEC_RULES_ENTITY_TYPE, always('spec:update')],
  [SCRIPT_PACKAGE_ENTITY_TYPE, a('script')],
  [FILES_ENTITY_TYPE, { judged: 'by-member', thing: 'file', membersPath: FILES_REFS_PATH }],
  [TRUSTED_ROOTS_ENTITY_TYPE, always('certificate:update')],

  // The order of a tree's collections follows the tree's own thing.
  [
    WORKSPACE_ROOTS_ENTITY_TYPE,
    {
      judged: 'by-set',
      actBySetPath: new Map<string, WorkspaceAct>([
        [WORKSPACE_ROOTS_RULE_COLLECTIONS_PATH, 'rule:update'],
        [WORKSPACE_ROOTS_REQUEST_COLLECTIONS_PATH, 'request:update'],
        [WORKSPACE_ROOTS_TEMPLATE_COLLECTIONS_PATH, 'template:update'],
      ]),
    },
  ],

  [EXTENSION_WORKSPACE_ENTITY_TYPE, { judged: 'as-the-workspace-list' }],

  [VAULT_ENTITY_TYPE, OUTSIDE],
  [LAYOUT_STATE_ENTITY_TYPE, OUTSIDE],
  [ACTIVE_WORKSPACE_ENTITY_TYPE, OUTSIDE],
  [SNAPSHOT_WATERMARK_ENTITY_TYPE, OUTSIDE],
  [NOT_ACCEPTED_ENTITY_TYPE, OUTSIDE],

  [PEOPLE_ENTITY_TYPE, THE_SERVERS],
]);

export function writeRowOfKind(kind: string): KindRow | undefined {
  return ROW_BY_KIND.get(kind);
}

/** Whether a kind is the server's alone to write — asked wherever a write could come from a person. */
export function isServerAloneKind(kind: string): boolean {
  return ROW_BY_KIND.get(kind)?.judged === 'server-alone';
}

/** Every kind the table holds a row for. */
export function kindsWithAWriteRow(): readonly string[] {
  return [...ROW_BY_KIND.keys()];
}
