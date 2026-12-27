/**
 * The face of a request's row, by kind. Every kind leads with its tag in
 * its family's tint — greyed while the request is a draft — and ends with
 * the word of its state and the dirty dot. An HTTP request and a GraphQL
 * one copy as a snippet; a gRPC, WebSocket or MQTT one is a session with
 * no one-command equivalent. Opening a row with saved responses opens
 * them too.
 */

import { compileGraphqlRequest, isConvertibleToGraphql } from '@openheaders/core/graphql';
import {
  GRAPHQL_REQUEST_ENTITY_TYPE,
  GRPC_REQUEST_ENTITY_TYPE,
  MQTT_REQUEST_ENTITY_TYPE,
  REQUEST_ENTITY_TYPE,
  WEBSOCKET_REQUEST_ENTITY_TYPE,
} from '@openheaders/core/sync';
import { isRequestComplete, requestReadsUnresolved } from '@openheaders/core/utils';
import { exportNodeFields } from '../../export-fields';
import { composeBadge, graphqlTag, grpcTag, methodTag, mqttTag, websocketTag } from '../../icons';
import { offeredRowWrites } from '../../offered-row';
import type { TreeNode } from '../../types';
import { placeOf } from '../row-place';
import type { GraphqlRequestFacts, HttpRequestFacts, RequestsRow, SessionRequestFacts } from './request-rows';
import type { RequestsFaceContext } from './requests-context';

const QUIET = 'var(--ant-color-text-tertiary, #999)';

function draftBadge(ctx: RequestsFaceContext, complete: boolean, dirty: boolean): TreeNode['badge'] {
  return composeBadge(
    complete ? null : { label: ctx.t('workbench.sidebar.badge.draft'), color: QUIET },
    dirty ? ctx.dirtyTone : null,
    undefined,
    ctx.t,
  );
}

/**
 * Whether no reference of a complete request is a miss, read against
 * the collection it lives in. A reference that only waits — a mock that
 * is not running — leaves the row as it is.
 */
function resolves(ctx: RequestsFaceContext, request: NonNullable<HttpRequestFacts['request']>): boolean {
  const requestPath = typeof request.path === 'string' ? request.path : '';
  const owner = requestPath
    ? ctx.requestCollections.find((collection) => requestPath.startsWith(`${collection.path}/`))
    : undefined;
  const context = owner ? { collectionId: owner.uid } : undefined;
  return !requestReadsUnresolved(
    request,
    (name) => ctx.resolver.resolve(name, context),
    (name, namespace) => ctx.resolver.resolveScopedWithDiagnostics(name, namespace, context),
  );
}

export function httpRequestFace(row: RequestsRow, facts: HttpRequestFacts, ctx: RequestsFaceContext): TreeNode {
  const { act, t } = ctx;
  const { uid, request } = facts;
  const name = row.label;
  const complete = request ? isRequestComplete(request) : true;
  const resolvable = request && complete ? resolves(ctx, request) : true;
  const textBadge: { label: string; color: string } | null = !complete
    ? { label: t('workbench.sidebar.badge.draft'), color: QUIET }
    : !resolvable
      ? { label: t('workbench.sidebar.badge.unresolved'), color: 'var(--ant-color-error, #ff4d4f)' }
      : null;

  return {
    ...placeOf(row),
    icon: methodTag(facts.method, !complete || !resolvable),
    badge: composeBadge(textBadge, facts.dirty ? ctx.dirtyTone : null, undefined, t),
    canAddChild: false,
    onOpen: () => {
      if (facts.hasExamples) act.toggleExpand(row.id);
      act.onSelectRequest?.(uid, name, facts.method);
    },
    ...offeredRowWrites(ctx.offers.request, {
      onRename: async (next: string) => {
        void act.updateRequestData(uid, { name: next });
      },
      onDelete: () =>
        act.confirmDelete(name, () => {
          void act.deleteRequest(uid);
        }),
    }),
    // The row's own record rides as a draft, so the copy is exactly the
    // entity this row shows — no dependence on the host's Active workspace.
    ...(request
      ? {
          onCopyAsCurl: () => void act.copySnippet({ draft: request }, 'curl'),
          onCopyAsFetch: () => void act.copySnippet({ draft: request }, 'fetch'),
        }
      : {}),
    // The explicit bridge to the GraphQL kind — offered only where the body already IS GraphQL.
    ...(ctx.offers.request.convertToGraphql && request && isConvertibleToGraphql(request)
      ? {
          onConvertToGraphql: () =>
            act.convertToGraphql(request, (newUid, newName) => act.onSelectGraphqlRequest?.(newUid, newName)),
        }
      : {}),
    ...exportNodeFields({ kind: 'request', uid, name }, act.onExportEntity),
    awareness: { entityType: REQUEST_ENTITY_TYPE, entityId: uid },
  };
}

export function graphqlRequestFace(row: RequestsRow, facts: GraphqlRequestFacts, ctx: RequestsFaceContext): TreeNode {
  const { act } = ctx;
  const { uid, request } = facts;
  const name = row.label;
  // Complete once it has an endpoint URL — a draft until then, as its sibling kinds.
  const complete = !request || request.url.trim().length > 0;

  return {
    ...placeOf(row),
    icon: graphqlTag(!complete),
    badge: draftBadge(ctx, complete, facts.dirty),
    canAddChild: false,
    onOpen: () => {
      if (facts.hasExamples) act.toggleExpand(row.id);
      act.onSelectGraphqlRequest?.(uid, name);
    },
    ...offeredRowWrites(ctx.offers.request, {
      onRename: async (next: string) => {
        void act.updateGraphqlRequestData(uid, { name: next });
      },
      onDelete: () =>
        act.confirmDelete(name, () => {
          void act.deleteGraphqlRequest(uid);
        }),
    }),
    // The snippet rides the compile — one POST of the envelope, resolved host-side as a Query would be.
    ...(request
      ? {
          onCopyAsCurl: () => void act.copySnippet({ draft: compileGraphqlRequest(request) }, 'curl'),
          onCopyAsFetch: () => void act.copySnippet({ draft: compileGraphqlRequest(request) }, 'fetch'),
        }
      : {}),
    awareness: { entityType: GRAPHQL_REQUEST_ENTITY_TYPE, entityId: uid },
  };
}

/** A gRPC, WebSocket or MQTT request: a session, named and opened; no snippet, no export of its own. */
export function sessionRequestFace(row: RequestsRow, facts: SessionRequestFacts, ctx: RequestsFaceContext): TreeNode {
  const { act } = ctx;
  const { uid } = facts;
  const name = row.label;
  const remove = (run: () => unknown) => () =>
    act.confirmDelete(name, () => {
      void run();
    });
  const shared = (complete: boolean) => ({
    ...placeOf(row),
    badge: draftBadge(ctx, complete, facts.dirty),
    canAddChild: false,
  });
  const opens = (select: () => void) => () => {
    if (facts.hasExamples) act.toggleExpand(row.id);
    select();
  };

  if (facts.type === 'grpc-request') {
    // Complete once it has a target and a picked rpc.
    const complete = !facts.request || (facts.request.url.trim().length > 0 && facts.request.method !== undefined);
    return {
      ...shared(complete),
      icon: grpcTag(!complete),
      onOpen: opens(() => act.onSelectGrpcRequest?.(uid, name)),
      ...offeredRowWrites(ctx.offers.request, {
        onRename: async (next: string) => {
          void act.updateGrpcRequestData(uid, { name: next });
        },
        onDelete: remove(() => act.deleteGrpcRequest(uid)),
      }),
      awareness: { entityType: GRPC_REQUEST_ENTITY_TYPE, entityId: uid },
    };
  }
  if (facts.type === 'websocket-request') {
    const complete = !facts.request || facts.request.url.trim().length > 0;
    return {
      ...shared(complete),
      icon: websocketTag(facts.flavor, !complete),
      onOpen: opens(() => act.onSelectWebSocketRequest?.(uid, name, facts.flavor)),
      ...offeredRowWrites(ctx.offers.request, {
        onRename: async (next: string) => {
          void act.updateWebSocketRequestData(uid, { name: next });
        },
        onDelete: remove(() => act.deleteWebSocketRequest(uid)),
      }),
      awareness: { entityType: WEBSOCKET_REQUEST_ENTITY_TYPE, entityId: uid },
    };
  }
  const complete = !facts.request || facts.request.url.trim().length > 0;
  return {
    ...shared(complete),
    icon: mqttTag(!complete),
    onOpen: opens(() => act.onSelectMqttRequest?.(uid, name)),
    ...offeredRowWrites(ctx.offers.request, {
      onRename: async (next: string) => {
        void act.updateMqttRequestData(uid, { name: next });
      },
      onDelete: remove(() => act.deleteMqttRequest(uid)),
    }),
    awareness: { entityType: MQTT_REQUEST_ENTITY_TYPE, entityId: uid },
  };
}
