/**
 * The person's version of a "Not accepted" entry's item (the Permissions
 * plan, section 5) — what a page shows or copies of an entry.
 *
 * The entry's writes are minted fresh, as an Apply again mints them, and
 * folded over the item as the engine holds it now; the engine keeps
 * nothing of the fold. What comes out is read by the kind's own
 * projector, so it is the item a snapshot of the kind would hand a page
 * had the writes been applied. An item deleted since is read as it last
 * showed, with the writes over it.
 */

import type { NotAcceptedVersion, NotAcceptedVersionKind, NotAcceptedVersionRead } from '@openheaders/core/protocol';
import {
  COLLECTION_ENTITY_TYPE,
  ENVIRONMENT_ENTITY_TYPE,
  FOLDER_ENTITY_TYPE,
  freshNotAcceptedWrites,
  GRAPHQL_REQUEST_ENTITY_TYPE,
  GRPC_REQUEST_ENTITY_TYPE,
  LIVE_VARIABLE_ENTITY_TYPE,
  LIVE_WORKFLOW_ENTITY_TYPE,
  MOCK_ENTITY_TYPE,
  MQTT_REQUEST_ENTITY_TYPE,
  type NotAcceptedItem,
  notAcceptedEntryKey,
  REQUEST_COLLECTION_ENTITY_TYPE,
  REQUEST_ENTITY_TYPE,
  REQUEST_FOLDER_ENTITY_TYPE,
  RULE_ENTITY_TYPE,
  SPEC_ENTITY_TYPE,
  TEMPLATE_COLLECTION_ENTITY_TYPE,
  TEMPLATE_ENTITY_TYPE,
  TEMPLATE_FOLDER_ENTITY_TYPE,
  WEBSOCKET_REQUEST_ENTITY_TYPE,
  WORKSPACE_VARIABLES_ENTITY_TYPE,
} from '@openheaders/core/sync';
import type { EntityReads } from '../../oracle';
import { projectCollectionByUid } from '../../post-state/collection-post-state';
import { projectEnvironmentByUid } from '../../post-state/env-post-state';
import { projectFolderByUid } from '../../post-state/folder-post-state';
import { projectGraphqlRequestByUid } from '../../post-state/graphql-request-post-state';
import { projectGrpcRequestByUid } from '../../post-state/grpc-request-post-state';
import { projectLiveVariableByUid } from '../../post-state/live-variable-post-state';
import { projectLiveWorkflowByUid } from '../../post-state/live-workflow-post-state';
import { projectMockByUid } from '../../post-state/mock-post-state';
import { projectMqttRequestByUid } from '../../post-state/mqtt-request-post-state';
import { projectRequestCollectionByUid } from '../../post-state/request-collection-post-state';
import { projectRequestFolderByUid } from '../../post-state/request-folder-post-state';
import { projectRequestByUid } from '../../post-state/request-post-state';
import { projectRuleByUid } from '../../post-state/rule-post-state';
import { projectSpecByUid } from '../../post-state/spec-post-state';
import { projectTemplateCollectionByUid } from '../../post-state/template-collection-post-state';
import { projectTemplateFolderByUid } from '../../post-state/template-folder-post-state';
import { projectTemplateByUid } from '../../post-state/template-post-state';
import { projectWebSocketRequestByUid } from '../../post-state/websocket-request-post-state';
import { projectWorkspaceVariablesSingleton } from '../../post-state/workspace-variables-post-state';
import { acquireScopeEngine } from '../../scope-engine-accessor';
import { notAcceptedEntriesHeld } from './held';

type VersionOf<K extends NotAcceptedVersionKind> = Extract<NotAcceptedVersion, { itemType: K }>;

/** A kind's item read off the engine's reads, by the kind's own projector. */
type VersionReaders = {
  readonly [K in NotAcceptedVersionKind]: (reads: EntityReads, id: string) => VersionOf<K> | null;
};

function versionOf<K extends string, T>(itemType: K, item: T | null | undefined): { itemType: K; item: T } | null {
  return item ? { itemType, item } : null;
}

const VERSION_READERS: VersionReaders = {
  [RULE_ENTITY_TYPE]: (reads, id) => versionOf(RULE_ENTITY_TYPE, projectRuleByUid(reads, id)?.rule),
  [COLLECTION_ENTITY_TYPE]: (reads, id) =>
    versionOf(COLLECTION_ENTITY_TYPE, projectCollectionByUid(reads, id)?.collection),
  [FOLDER_ENTITY_TYPE]: (reads, id) => versionOf(FOLDER_ENTITY_TYPE, projectFolderByUid(reads, id)?.folder),
  [REQUEST_ENTITY_TYPE]: (reads, id) => versionOf(REQUEST_ENTITY_TYPE, projectRequestByUid(reads, id)?.request),
  [GRPC_REQUEST_ENTITY_TYPE]: (reads, id) =>
    versionOf(GRPC_REQUEST_ENTITY_TYPE, projectGrpcRequestByUid(reads, id)?.grpcRequest),
  [WEBSOCKET_REQUEST_ENTITY_TYPE]: (reads, id) =>
    versionOf(WEBSOCKET_REQUEST_ENTITY_TYPE, projectWebSocketRequestByUid(reads, id)?.websocketRequest),
  [MQTT_REQUEST_ENTITY_TYPE]: (reads, id) =>
    versionOf(MQTT_REQUEST_ENTITY_TYPE, projectMqttRequestByUid(reads, id)?.mqttRequest),
  [GRAPHQL_REQUEST_ENTITY_TYPE]: (reads, id) =>
    versionOf(GRAPHQL_REQUEST_ENTITY_TYPE, projectGraphqlRequestByUid(reads, id)?.graphqlRequest),
  [REQUEST_COLLECTION_ENTITY_TYPE]: (reads, id) =>
    versionOf(REQUEST_COLLECTION_ENTITY_TYPE, projectRequestCollectionByUid(reads, id)?.collection),
  [REQUEST_FOLDER_ENTITY_TYPE]: (reads, id) =>
    versionOf(REQUEST_FOLDER_ENTITY_TYPE, projectRequestFolderByUid(reads, id)?.folder),
  [TEMPLATE_ENTITY_TYPE]: (reads, id) => versionOf(TEMPLATE_ENTITY_TYPE, projectTemplateByUid(reads, id)?.template),
  [TEMPLATE_COLLECTION_ENTITY_TYPE]: (reads, id) =>
    versionOf(TEMPLATE_COLLECTION_ENTITY_TYPE, projectTemplateCollectionByUid(reads, id)?.collection),
  [TEMPLATE_FOLDER_ENTITY_TYPE]: (reads, id) =>
    versionOf(TEMPLATE_FOLDER_ENTITY_TYPE, projectTemplateFolderByUid(reads, id)?.folder),
  [ENVIRONMENT_ENTITY_TYPE]: (reads, id) =>
    versionOf(ENVIRONMENT_ENTITY_TYPE, projectEnvironmentByUid(reads, id)?.environment),
  [WORKSPACE_VARIABLES_ENTITY_TYPE]: (reads) =>
    versionOf(WORKSPACE_VARIABLES_ENTITY_TYPE, projectWorkspaceVariablesSingleton(reads)?.workspaceVariables),
  [LIVE_WORKFLOW_ENTITY_TYPE]: (reads, id) =>
    versionOf(LIVE_WORKFLOW_ENTITY_TYPE, projectLiveWorkflowByUid(reads, id)?.workflow),
  [LIVE_VARIABLE_ENTITY_TYPE]: (reads, id) =>
    versionOf(LIVE_VARIABLE_ENTITY_TYPE, projectLiveVariableByUid(reads, id)?.liveVariable),
  [SPEC_ENTITY_TYPE]: (reads, id) => versionOf(SPEC_ENTITY_TYPE, projectSpecByUid(reads, id)?.spec),
  [MOCK_ENTITY_TYPE]: (reads, id) => versionOf(MOCK_ENTITY_TYPE, projectMockByUid(reads, id)?.mock),
};

function hasVersion(itemType: string): itemType is NotAcceptedVersionKind {
  return Object.hasOwn(VERSION_READERS, itemType);
}

const NO_VERSION: NotAcceptedVersionRead = { found: false, reason: 'no-version' };

/** The version of the entry of `workspaceId` that `item` names. */
export async function readNotAcceptedVersion(
  workspaceId: string,
  item: NotAcceptedItem,
): Promise<NotAcceptedVersionRead> {
  const scope = acquireScopeEngine(workspaceId);
  try {
    await scope.hydrated;
    const entry = notAcceptedEntriesHeld(scope).get(notAcceptedEntryKey(item));
    if (!entry) return { found: false, reason: 'not-listed' };
    const { itemType, itemId } = entry;
    if (!hasVersion(itemType)) return NO_VERSION;

    const fresh = freshNotAcceptedWrites(scope.mintContext(), entry);
    const reads = scope.oracle.readsWith(itemType, itemId, fresh, { pastDelete: true });
    const version = VERSION_READERS[itemType](reads, itemId);
    if (!version) return NO_VERSION;
    return { found: true, version, deletedSince: scope.oracle.isTombstoned(itemType, itemId) };
  } finally {
    scope.release();
  }
}
