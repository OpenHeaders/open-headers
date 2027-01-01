/**
 * useGraphqlSchema — the request's resolved schema in one hook: the
 * source (the spec binding's linked `graphql` Spec — the request's own
 * ids-only `specLink` or its collection's, the synced form; otherwise
 * what the endpoint answered under introspection, kept on THIS device
 * and keyed by this request), the schema model built from it, the
 * source's own problems, and the introspection plane: `introspect()`
 * runs `INTROSPECTION_QUERY` THROUGH THE COMPILE — the live draft with
 * the introspection document as its query rides the same
 * `executeGraphqlRequest` route the Query button uses — and the same
 * PLACE (the query's resolved target, so a delegated query introspects
 * through the place that opens its socket) — so the request's auth,
 * headers, inherited settings, proxy, CA and cookies all apply; never a
 * bare fetch. An answer replaces the kept one with its stamp and the
 * endpoint as written; a failure leaves the kept one standing and is
 * told by kind, for as long as the request writes the endpoint it was
 * asked at and introspection is the source.
 */

import type { ExecutionPlaceTarget } from '@openheaders/core/bridge';
import {
  type GraphqlSchema,
  INTROSPECTION_QUERY,
  readGraphqlSchemaSource,
  type SchemaResult,
  schemaFromIntrospection,
} from '@openheaders/core/graphql';
import type { ExecutedRequestSnapshot, GraphqlRequest, Spec } from '@openheaders/core/types';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { draftEntity, type GraphqlDraft } from './draft';
import {
  type GraphqlIntrospectionCacheEntry,
  readIntrospectionCache,
  writeIntrospectionCache,
} from './graphql-schema-cache';
import type { GraphqlSpecBinding } from './useGraphqlSpecBinding';

export type GraphqlSchemaSourceChoice = 'introspection' | 'spec';

/** Why an introspection did not yield a schema — by kind, with the
 *  endpoint's own words; the window writes the sentence
 *  (`graphql-introspection-copy.ts`). */
export type GraphqlIntrospectionFailure =
  | { readonly kind: 'no-answer' }
  | { readonly kind: 'transport'; readonly message: string }
  | { readonly kind: 'http'; readonly status: number; readonly statusText: string }
  | { readonly kind: 'graphql-errors'; readonly messages: readonly string[] }
  | { readonly kind: 'no-schema' }
  | { readonly kind: 'malformed'; readonly messages: readonly string[] };

export interface GraphqlSchemaState {
  /** The source the schema resolves from — `spec` while a link binds one (own or the collection's). */
  readonly choice: GraphqlSchemaSourceChoice;
  readonly schema: GraphqlSchema | null;
  /** The resolved source's build problems (an SDL type defined twice, a malformed introspection). */
  readonly problems: readonly string[];
  /** What this device keeps of the request's endpoint, whichever source stands. */
  readonly kept: GraphqlIntrospectionCacheEntry | null;
  /** An introspection is out. */
  readonly introspecting: boolean;
  /** Why the last introspection gave no schema — said of the endpoint
   *  it was asked at, while introspection is the source: null after an
   *  answer, before any fetch, once the request writes another
   *  endpoint, and while a linked spec stands. */
  readonly failure: GraphqlIntrospectionFailure | null;
  /** Run (or re-run) the introspection through the compile; resolves
   *  with the failure, or null on an answer and where nothing was asked
   *  — no workspace to keep an answer under. */
  readonly introspect: () => Promise<GraphqlIntrospectionFailure | null>;
  /** Reads the resolved source again — a linked spec's text, or the kept answer. */
  readonly refresh: () => void;
  /** When the resolved source was last read. */
  readonly readAt: number;
}

interface UseGraphqlSchemaArgs {
  entity: GraphqlRequest;
  draft: GraphqlDraft;
  workspaceId: string | null;
  /** The spec binding — its linked spec is the schema source. */
  binding: GraphqlSpecBinding;
  /** The query's resolved place — the introspection rides it; null when the socket opens here. */
  executionPlace: ExecutionPlaceTarget | null;
  executeGraphql: (input: {
    draft: GraphqlRequest;
    executionPlace?: ExecutionPlaceTarget;
  }) => Promise<ExecutedRequestSnapshot | null>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** The introspection answer read off the HTTP snapshot the compile produced. */
export function readIntrospectionSnapshot(
  snapshot: ExecutedRequestSnapshot | null,
): { ok: true; introspection: unknown; result: SchemaResult } | { ok: false; failure: GraphqlIntrospectionFailure } {
  if (snapshot === null) return { ok: false, failure: { kind: 'no-answer' } };
  if (snapshot.error !== null) return { ok: false, failure: { kind: 'transport', message: snapshot.error } };
  if (snapshot.status < 200 || snapshot.status >= 300) {
    return { ok: false, failure: { kind: 'http', status: snapshot.status, statusText: snapshot.statusText } };
  }
  if (snapshot.bodyEncoding === 'base64' || snapshot.bodyTruncated)
    return { ok: false, failure: { kind: 'no-schema' } };
  let parsed: unknown;
  try {
    parsed = JSON.parse(snapshot.body);
  } catch {
    return { ok: false, failure: { kind: 'no-schema' } };
  }
  const data = isRecord(parsed) && isRecord(parsed.data) ? parsed.data : null;
  if (data === null || !isRecord(data.__schema)) {
    const errors = isRecord(parsed) && Array.isArray(parsed.errors) ? parsed.errors : [];
    const messages = errors.flatMap((entry) =>
      isRecord(entry) && typeof entry.message === 'string' ? [entry.message] : [],
    );
    return { ok: false, failure: messages.length > 0 ? { kind: 'graphql-errors', messages } : { kind: 'no-schema' } };
  }
  const introspection = { __schema: data.__schema };
  const result = schemaFromIntrospection(introspection);
  if (result.schema === null) {
    return { ok: false, failure: { kind: 'malformed', messages: result.errors.map((error) => error.message) } };
  }
  return { ok: true, introspection, result };
}

function specRootContent(spec: Spec): string | null {
  const root = spec.files.find((f) => f.uid === spec.rootFileUid) ?? spec.files[0];
  return root ? root.content : null;
}

export function useGraphqlSchema({
  entity,
  draft,
  workspaceId,
  binding,
  executionPlace,
  executeGraphql,
}: UseGraphqlSchemaArgs): GraphqlSchemaState {
  const linkedSpec = binding.kind === 'linked' ? binding.spec : null;
  const choice: GraphqlSchemaSourceChoice = binding.kind === 'unlinked' ? 'introspection' : 'spec';

  // The local plane's entry for this request — read once per request,
  // replaced by each introspection that answers.
  const [kept, setKept] = useState<GraphqlIntrospectionCacheEntry | null>(null);
  const [introspecting, setIntrospecting] = useState(false);
  // The last introspection's failure with the endpoint it was asked at.
  const [failed, setFailed] = useState<{ failure: GraphqlIntrospectionFailure; url: string } | null>(null);
  const requestUid = entity.uid;
  useEffect(() => {
    if (workspaceId === null) return;
    let alive = true;
    void readIntrospectionCache(workspaceId, requestUid).then((entry) => {
      if (alive) setKept(entry);
    });
    return () => {
      alive = false;
    };
  }, [workspaceId, requestUid]);

  const introspect = useCallback(async (): Promise<GraphqlIntrospectionFailure | null> => {
    if (workspaceId === null) return null;
    setIntrospecting(true);
    const { variables: _variables, operationName: _operationName, ...rest } = draftEntity(entity, draft);
    const snapshot = await executeGraphql({
      draft: { ...rest, query: INTROSPECTION_QUERY },
      ...(executionPlace !== null ? { executionPlace } : {}),
    });
    const read = readIntrospectionSnapshot(snapshot);
    if (read.ok) {
      const entry: GraphqlIntrospectionCacheEntry = {
        fetchedAt: new Date().toISOString(),
        url: draft.url,
        introspection: read.introspection,
      };
      await writeIntrospectionCache(workspaceId, entity.uid, entry);
      setKept(entry);
    }
    setFailed(read.ok ? null : { failure: read.failure, url: draft.url });
    setIntrospecting(false);
    return read.ok ? null : read.failure;
  }, [entity, draft, workspaceId, executionPlace, executeGraphql]);

  const [readNonce, setReadNonce] = useState(0);
  const refresh = useCallback(() => setReadNonce((n) => n + 1), []);
  const resolved = useMemo<{ schema: GraphqlSchema | null; problems: readonly string[]; readAt: number }>(() => {
    void readNonce;
    const readAt = Date.now();
    if (choice === 'spec') {
      const content = linkedSpec === null ? null : specRootContent(linkedSpec);
      if (content === null) return { schema: null, problems: [], readAt };
      const source = readGraphqlSchemaSource(content);
      return { schema: source.result.schema, problems: source.result.errors.map((error) => error.message), readAt };
    }
    if (kept === null) return { schema: null, problems: [], readAt };
    const result = schemaFromIntrospection(kept.introspection);
    return { schema: result.schema, problems: result.errors.map((error) => error.message), readAt };
  }, [choice, linkedSpec, kept, readNonce]);

  return {
    choice,
    schema: resolved.schema,
    problems: resolved.problems,
    kept,
    introspecting,
    failure: choice === 'introspection' && failed !== null && failed.url === draft.url ? failed.failure : null,
    introspect,
    refresh,
    readAt: resolved.readAt,
  };
}
