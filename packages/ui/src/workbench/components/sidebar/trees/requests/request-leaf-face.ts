/**
 * The face of a request's row, by kind. Every kind leads with its tag in
 * its family's tint — greyed while the request is a draft — and ends with
 * the word of its state and the dirty dot. A row of every kind says how
 * its references read: "unresolved" for a miss, greyed as a draft is;
 * "no value yet" for one that waits for a run — a live variable no run
 * has filled, a step's capture — the tag in its colour: nothing is to
 * be mended in the request. An HTTP
 * request and a GraphQL one copy as a snippet; a gRPC, WebSocket or MQTT
 * one is a session with no one-command equivalent. Opening a row with
 * saved responses opens them too.
 */

import { compileGraphqlRequest, isConvertibleToGraphql } from '@openheaders/core/graphql';
import {
  collectGraphqlRequestTemplateStrings,
  collectGrpcRequestTemplateStrings,
  collectMqttRequestTemplateStrings,
  collectRequestTemplateStrings,
  collectWebSocketRequestTemplateStrings,
} from '@openheaders/core/live';
import {
  GRAPHQL_REQUEST_ENTITY_TYPE,
  GRPC_REQUEST_ENTITY_TYPE,
  MQTT_REQUEST_ENTITY_TYPE,
  REQUEST_ENTITY_TYPE,
  WEBSOCKET_REQUEST_ENTITY_TYPE,
} from '@openheaders/core/sync';
import { isRequestComplete, scannedReferencesReading } from '@openheaders/core/utils';
import type { ReferencesReading } from '@openheaders/core/variables';
import type { Translate } from '@openheaders/ui/context/LocaleContext';
import { exportNodeFields } from '../../export-fields';
import { type BadgeWord, composeBadge, graphqlTag, grpcTag, methodTag, mqttTag, websocketTag } from '../../icons';
import { offeredRowWrites } from '../../offered-row';
import type { TreeNode } from '../../types';
import { placeOf } from '../row-place';
import type { GraphqlRequestFacts, HttpRequestFacts, RequestsRow, SessionRequestFacts } from './request-rows';
import type { RequestsFaceContext } from './requests-context';

const QUIET = 'var(--ant-color-text-tertiary, #999)';

/** The word a row ends with: a draft's, else what its references read. */
export function stateWord(t: Translate, complete: boolean, reading: ReferencesReading = 'resolved'): BadgeWord | null {
  if (!complete) return { label: t('workbench.sidebar.badge.draft'), color: QUIET };
  if (reading === 'unresolved') {
    return { label: t('workbench.sidebar.badge.unresolved'), color: 'var(--ant-color-error, #ff4d4f)' };
  }
  if (reading === 'no-value') {
    return { label: t('workbench.sidebar.badge.noValue'), className: 'oh-ref-no-value-word' };
  }
  return null;
}

function stateBadge(
  ctx: RequestsFaceContext,
  complete: boolean,
  dirty: boolean,
  reading?: ReferencesReading,
): TreeNode['badge'] {
  return composeBadge(stateWord(ctx.t, complete, reading), dirty ? ctx.dirtyTone : null, undefined, ctx.t);
}

/** The lookups of a row's request, against the collection it lives in. */
function lookupsOf(ctx: RequestsFaceContext, request: { path: string }) {
  const requestPath = typeof request.path === 'string' ? request.path : '';
  const owner = requestPath
    ? ctx.requestCollections.find((collection) => requestPath.startsWith(`${collection.path}/`))
    : undefined;
  const context = owner ? { collectionId: owner.uid } : undefined;
  return {
    flat: (name: string) => ctx.resolver.resolve(name, context),
    scoped: (name: string, namespace: Parameters<typeof ctx.resolver.resolveScopedWithDiagnostics>[1]) =>
      ctx.resolver.resolveScopedWithDiagnostics(name, namespace, context),
  };
}

/** How a complete request's references read, over its kind's own scan; a draft's are not read. */
function referencesOf<R extends { path: string }>(
  ctx: RequestsFaceContext,
  request: R | undefined,
  complete: boolean,
  scan: (request: R) => readonly string[],
): ReferencesReading {
  if (!request || !complete) return 'resolved';
  const lookups = lookupsOf(ctx, request);
  return scannedReferencesReading(() => scan(request), lookups.flat, lookups.scoped);
}

export function httpRequestFace(row: RequestsRow, facts: HttpRequestFacts, ctx: RequestsFaceContext): TreeNode {
  const { act } = ctx;
  const { uid, request } = facts;
  const name = row.label;
  const complete = request ? isRequestComplete(request) : true;
  const reading = referencesOf(ctx, request, complete, collectRequestTemplateStrings);

  return {
    ...placeOf(row),
    icon: methodTag(facts.method, !complete || reading === 'unresolved'),
    badge: stateBadge(ctx, complete, facts.dirty, reading),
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
  const reading = referencesOf(ctx, request, complete, collectGraphqlRequestTemplateStrings);

  return {
    ...placeOf(row),
    icon: graphqlTag(!complete || reading === 'unresolved'),
    badge: stateBadge(ctx, complete, facts.dirty, reading),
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
  const shared = (complete: boolean, reading?: ReferencesReading) => ({
    ...placeOf(row),
    badge: stateBadge(ctx, complete, facts.dirty, reading),
    canAddChild: false,
  });
  const opens = (select: () => void) => () => {
    if (facts.hasExamples) act.toggleExpand(row.id);
    select();
  };

  if (facts.type === 'grpc-request') {
    // Complete once it has a target and a picked rpc.
    const { request } = facts;
    const complete = !request || (request.url.trim().length > 0 && request.method !== undefined);
    const reading = referencesOf(ctx, request, complete, collectGrpcRequestTemplateStrings);
    return {
      ...shared(complete, reading),
      icon: grpcTag(!complete || reading === 'unresolved'),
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
    const { request } = facts;
    const complete = !request || request.url.trim().length > 0;
    const reading = referencesOf(ctx, request, complete, collectWebSocketRequestTemplateStrings);
    return {
      ...shared(complete, reading),
      icon: websocketTag(facts.flavor, !complete || reading === 'unresolved'),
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
  const { request } = facts;
  const complete = !request || request.url.trim().length > 0;
  const reading = referencesOf(ctx, request, complete, collectMqttRequestTemplateStrings);
  return {
    ...shared(complete, reading),
    icon: mqttTag(!complete || reading === 'unresolved'),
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
