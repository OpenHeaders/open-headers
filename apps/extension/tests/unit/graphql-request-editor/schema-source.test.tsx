// @vitest-environment jsdom
/**
 * Where a GraphQL request's schema comes from — the reader
 * (`useGraphqlSchema`) and the Schema tab that draws it, the gRPC
 * Service definition tab's sibling. Pins:
 *   - an introspection that answers is kept on this device with when it
 *     answered and the endpoint as the request wrote it; one that gives
 *     no schema leaves the earlier answer standing and is said by kind;
 *   - a failure is said of the endpoint it was asked at, and only while
 *     introspection is the source; an answer clears it;
 *   - nothing is asked with no workspace to keep the answer under;
 *   - the tab under each source: the stamp (and the endpoint, once the
 *     request writes another), the fetch that becomes Refresh, the
 *     failure's own line, the standing schema's counts — never another
 *     source's — and the linked spec with the way to the Spec tab;
 *   - each failure kind as the window says it.
 */

// The source select's open list measures itself.
import '../../helpers/resize-observer';

import { readGraphqlSchemaSource } from '@openheaders/core/graphql';
import type { ExecutedRequestSnapshot, GraphqlRequest, Spec } from '@openheaders/core/types';
import { buildEmptyGraphqlRequest } from '@openheaders/core/utils';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { draftFromGraphqlRequest } from '@openheaders/ui/workbench/components/graphql-request-editor/draft';
import GraphqlSchemaTab from '@openheaders/ui/workbench/components/graphql-request-editor/GraphqlSchemaTab';
import { introspectionFailureText } from '@openheaders/ui/workbench/components/graphql-request-editor/graphql-introspection-copy';
import {
  readIntrospectionCache,
  writeIntrospectionCache,
} from '@openheaders/ui/workbench/components/graphql-request-editor/graphql-schema-cache';
import {
  type GraphqlIntrospectionFailure,
  type GraphqlSchemaState,
  useGraphqlSchema,
} from '@openheaders/ui/workbench/components/graphql-request-editor/use-graphql-schema';
import type {
  GraphqlSpecBinding,
  GraphqlSpecBindingState,
} from '@openheaders/ui/workbench/components/graphql-request-editor/useGraphqlSpecBinding';
import { createImportedGraphqlSpecSeed } from '@openheaders/ui/workbench/components/specs/spec-scaffold';
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(cleanup);

const ENDPOINT = 'https://api.openheaders.io/graphql';
const OTHER_ENDPOINT = 'https://staging.openheaders.io/graphql';

const ORDERS: GraphqlRequest = {
  ...buildEmptyGraphqlRequest({ uid: 'gql00001', path: 'requests/shop-col00001/orders-gql00001', name: 'Orders' }),
  url: ENDPOINT,
  query: 'query Orders { orders { id } }',
};

function snapshot(over: Partial<ExecutedRequestSnapshot>): ExecutedRequestSnapshot {
  return {
    status: 200,
    statusText: 'OK',
    url: ENDPOINT,
    headers: [],
    body: '',
    bodyTruncated: false,
    bodyBytes: 0,
    durationMs: 1,
    error: null,
    scriptResult: null,
    ...over,
  } as ExecutedRequestSnapshot;
}

const INTROSPECTION = {
  __schema: {
    queryType: { name: 'Query' },
    types: [{ kind: 'OBJECT', name: 'Query', fields: [] }],
    directives: [],
  },
};
const ANSWERED = snapshot({ body: JSON.stringify({ data: INTROSPECTION }) });
const REFUSED = snapshot({ status: 500, statusText: 'Internal Server Error', body: 'nope' });

const A_SPEC: Spec = {
  ...createImportedGraphqlSpecSeed(
    'Shop schema',
    'shop.graphql',
    'type Query { orders: [String] }\ntype Order { id: ID }',
  ),
  schemaVersion: 1,
  uid: 'spec0001',
  path: 'specs/shop-schema-spec0001',
};
const UNLINKED: GraphqlSpecBinding = { kind: 'unlinked' };
const LINKED: GraphqlSpecBinding = {
  kind: 'linked',
  source: 'request',
  spec: A_SPEC,
  collection: null,
  drifted: false,
};

type ExecuteGraphql = (input: { draft: GraphqlRequest }) => Promise<ExecutedRequestSnapshot | null>;

let nextWorkspace = 0;

/** The reader over one request, in a workspace of its own; `url` and `binding` are what the tab would rewrite. */
function readSchema(
  answers: Array<ExecutedRequestSnapshot | null>,
  workspaceId: string | null = `ws-schema-${nextWorkspace++}`,
) {
  const executeGraphql = vi.fn<ExecuteGraphql>(async () => answers.shift() ?? null);
  const hook = renderHook(
    ({ url, binding }: { url: string; binding: GraphqlSpecBinding }) =>
      useGraphqlSchema({
        entity: ORDERS,
        draft: { ...draftFromGraphqlRequest(ORDERS), url },
        workspaceId,
        binding,
        executionPlace: null,
        executeGraphql,
      }),
    { initialProps: { url: ENDPOINT, binding: UNLINKED } },
  );
  const introspect = async (): Promise<GraphqlIntrospectionFailure | null> => {
    let failure: GraphqlIntrospectionFailure | null = null;
    await act(async () => {
      failure = await hook.result.current.introspect();
    });
    return failure;
  };
  return { hook, executeGraphql, introspect, workspaceId };
}

describe("a GraphQL request's schema under introspection", () => {
  it('has nothing to show before any fetch', () => {
    const { hook } = readSchema([]);

    expect(hook.result.current).toMatchObject({
      choice: 'introspection',
      schema: null,
      kept: null,
      introspecting: false,
      failure: null,
    });
  });

  it('keeps an answer with when it came and the endpoint as written, and builds the schema from it', async () => {
    const { hook, introspect, workspaceId } = readSchema([ANSWERED]);

    expect(await introspect()).toBeNull();
    expect(hook.result.current.schema?.queryType).toBe('Query');
    expect(hook.result.current.kept).toMatchObject({ url: ENDPOINT, introspection: INTROSPECTION });
    expect(hook.result.current.failure).toBeNull();
    expect(await readIntrospectionCache(workspaceId ?? '', ORDERS.uid)).toMatchObject({ url: ENDPOINT });
  });

  it('leaves the earlier answer standing when a refresh gives no schema, and says why by kind', async () => {
    const { hook, introspect } = readSchema([ANSWERED, REFUSED]);
    await introspect();
    const kept = hook.result.current.kept;

    expect(await introspect()).toEqual({ kind: 'http', status: 500, statusText: 'Internal Server Error' });
    expect(hook.result.current.kept).toBe(kept);
    expect(hook.result.current.schema?.queryType).toBe('Query');
    expect(hook.result.current.failure).toEqual({ kind: 'http', status: 500, statusText: 'Internal Server Error' });
  });

  it('says a failure of the endpoint it was asked at, and only while introspection is the source', async () => {
    const { hook, introspect } = readSchema([REFUSED]);
    await introspect();
    expect(hook.result.current.failure).not.toBeNull();

    hook.rerender({ url: OTHER_ENDPOINT, binding: UNLINKED });
    expect(hook.result.current.failure).toBeNull();
    hook.rerender({ url: ENDPOINT, binding: UNLINKED });
    expect(hook.result.current.failure).not.toBeNull();

    hook.rerender({ url: ENDPOINT, binding: LINKED });
    expect(hook.result.current.choice).toBe('spec');
    expect(hook.result.current.failure).toBeNull();
  });

  it('clears the failure once the endpoint answers', async () => {
    const { hook, introspect } = readSchema([null, ANSWERED]);

    expect(await introspect()).toEqual({ kind: 'no-answer' });
    expect(hook.result.current.failure).toEqual({ kind: 'no-answer' });
    expect(await introspect()).toBeNull();
    expect(hook.result.current.failure).toBeNull();
  });

  it('stands on a linked spec over a kept answer, and brings the answer back when unlinked', async () => {
    const { hook, introspect } = readSchema([ANSWERED]);
    await introspect();

    hook.rerender({ url: ENDPOINT, binding: LINKED });
    expect(hook.result.current.schema?.types.has('Order')).toBe(true);
    expect(hook.result.current.kept).not.toBeNull();

    hook.rerender({ url: ENDPOINT, binding: UNLINKED });
    expect(hook.result.current.schema?.types.has('Order')).toBe(false);
    expect(hook.result.current.schema?.queryType).toBe('Query');
  });

  it('asks nothing with no workspace to keep the answer under', async () => {
    const { hook, executeGraphql, introspect } = readSchema([ANSWERED], null);

    expect(await introspect()).toBeNull();
    expect(executeGraphql).not.toHaveBeenCalled();
    expect(hook.result.current).toMatchObject({ kept: null, introspecting: false, failure: null });
  });

  it('reads an answer kept before its endpoint was recorded', async () => {
    const workspaceId = `ws-schema-${nextWorkspace++}`;
    await writeIntrospectionCache(workspaceId, ORDERS.uid, {
      fetchedAt: '2026-12-01T10:00:00.000Z',
      introspection: INTROSPECTION,
    });
    const { hook } = readSchema([], workspaceId);

    await waitFor(() => expect(hook.result.current.kept).not.toBeNull());
    expect(hook.result.current.kept?.url).toBeUndefined();
    expect(hook.result.current.schema?.queryType).toBe('Query');
  });
});

const NO_SPECS: GraphqlSpecBindingState = { binding: UNLINKED, graphqlSpecs: [] };
const ONE_SPEC_UNLINKED: GraphqlSpecBindingState = { binding: UNLINKED, graphqlSpecs: [A_SPEC] };
const ONE_SPEC_LINKED: GraphqlSpecBindingState = { binding: LINKED, graphqlSpecs: [A_SPEC] };

function schemaOf(text: string) {
  const { schema } = readGraphqlSchemaSource(text).result;
  if (schema === null) throw new Error('the schema source did not build');
  return schema;
}

const NOTHING_YET: GraphqlSchemaState = {
  choice: 'introspection',
  schema: null,
  problems: [],
  kept: null,
  introspecting: false,
  failure: null,
  introspect: async () => null,
};
const AN_ANSWER: GraphqlSchemaState = {
  ...NOTHING_YET,
  schema: schemaOf('type Query { orders: [String] }'),
  kept: { fetchedAt: '2026-12-01T10:00:00.000Z', url: ENDPOINT, introspection: INTROSPECTION },
};
const A_LINKED_SPEC: GraphqlSchemaState = {
  ...AN_ANSWER,
  choice: 'spec',
  schema: schemaOf('type Query { orders: [String] }\ntype Order { id: ID }'),
};

const text = (testId: string): string => screen.getByTestId(testId).textContent ?? '';

interface TabOver {
  state?: GraphqlSchemaState;
  specs?: GraphqlSpecBindingState;
  url?: string;
  offered?: boolean;
  mayImport?: boolean;
}

function renderTab({
  state = NOTHING_YET,
  specs = NO_SPECS,
  url = ENDPOINT,
  offered = true,
  mayImport = true,
}: TabOver) {
  const onIntrospect = vi.fn();
  const onUnlinkSpec = vi.fn();
  const onOpenSpecTab = vi.fn();
  render(
    <GraphqlSchemaTab
      state={state}
      specs={specs}
      url={url}
      {...(offered ? { onIntrospect } : {})}
      blockedReason={null}
      onUnlinkSpec={onUnlinkSpec}
      {...(mayImport ? { onImportSchema: () => undefined } : {})}
      onOpenSpecTab={onOpenSpecTab}
    />,
  );
  return { onIntrospect, onUnlinkSpec, onOpenSpecTab };
}

/** Pick a source in the tab's select. */
function pickSource(label: string): void {
  const select = screen.getByTestId('graphql-schema-source');
  fireEvent.mouseDown(select.querySelector('.ant-select-selector') ?? select);
  const option = [...document.querySelectorAll('.ant-select-item-option')].find((el) => el.textContent === label);
  if (option === undefined) throw new Error(`no source "${label}"`);
  fireEvent.click(option);
}

describe("a GraphQL request's Schema tab under GraphQL introspection", () => {
  it('says nothing is introspected yet, offers the fetch and the import on one line, and counts nothing', () => {
    renderTab({});

    expect(text('graphql-schema-stamp')).toMatch(/^Not introspected yet/);
    const fetch = screen.getByTestId('graphql-schema-introspect');
    expect(fetch.textContent).toBe('Use GraphQL introspection');
    expect(fetch.parentElement).toBe(screen.getByTestId('graphql-schema-import').parentElement);
    expect(fetch.parentElement?.textContent).toContain('OR');
    expect(screen.queryByTestId('graphql-schema-summary')).toBeNull();
    expect(screen.queryByTestId('graphql-schema-error')).toBeNull();
  });

  it('has no import where the person may not make a spec', () => {
    renderTab({ mayImport: false });

    expect(screen.queryByTestId('graphql-schema-import')).toBeNull();
    expect(screen.getByTestId('graphql-schema-introspect')).toBeTruthy();
  });

  it('says when the endpoint answered, turns the fetch into Refresh, and counts its types and roots', () => {
    renderTab({ state: AN_ANSWER });

    expect(text('graphql-schema-stamp')).toMatch(/^Introspected /);
    expect(text('graphql-schema-stamp')).not.toContain(' from ');
    expect(text('graphql-schema-introspect')).toBe('Refresh');
    expect(text('graphql-schema-summary')).toBe('1 typeQuery');
  });

  it('names the endpoint the answer came from once the request writes another', () => {
    renderTab({ state: AN_ANSWER, url: OTHER_ENDPOINT });

    expect(text('graphql-schema-stamp')).toMatch(new RegExp(`^Introspected .+ from ${ENDPOINT}$`));
  });

  it('names no endpoint for an answer kept before one was recorded', () => {
    const { url: _url, ...kept } = AN_ANSWER.kept ?? { fetchedAt: '', introspection: null };
    renderTab({ state: { ...AN_ANSWER, kept }, url: OTHER_ENDPOINT });

    expect(text('graphql-schema-stamp')).toMatch(/^Introspected /);
    expect(text('graphql-schema-stamp')).not.toContain(' from ');
  });

  it('says a failed refresh in its own line and still counts the earlier answer', () => {
    renderTab({
      state: { ...AN_ANSWER, failure: { kind: 'http', status: 500, statusText: 'Internal Server Error' } },
    });

    expect(text('graphql-schema-error')).toBe('Introspection failed: HTTP 500 Internal Server Error');
    expect(text('graphql-schema-summary')).toBe('1 typeQuery');
  });

  it('spins the fetch while it is out', () => {
    renderTab({ state: { ...NOTHING_YET, introspecting: true } });

    expect(screen.getByTestId('graphql-schema-introspect').className).toContain('ant-btn-loading');
  });

  it('lists the schema’s build problems under the counts', () => {
    renderTab({ state: { ...AN_ANSWER, problems: ['Type "Order" is defined twice.'] } });

    expect(text('graphql-schema-problems')).toBe('1 schema problemType "Order" is defined twice.');
  });
});

describe("a GraphQL request's Schema tab under Linked GraphQL spec", () => {
  it('names the linked spec with the way to the Spec tab, counts its types, and has no fetch', () => {
    const { onOpenSpecTab } = renderTab({ state: A_LINKED_SPEC, specs: ONE_SPEC_LINKED });

    expect(text('graphql-schema-source')).toContain('Linked GraphQL spec');
    expect(text('graphql-schema-spec-name')).toBe('Shop schema');
    expect(text('graphql-schema-summary')).toBe('2 typesQuery');
    expect(screen.queryByTestId('graphql-schema-introspect')).toBeNull();
    expect(screen.queryByTestId('graphql-schema-stamp')).toBeNull();

    fireEvent.click(screen.getByTestId('graphql-schema-spec-link'));
    expect(text('graphql-schema-spec-link')).toBe('Change in the Spec tab');
    expect(onOpenSpecTab).toHaveBeenCalledTimes(1);
  });

  it('clears the link on a pick of GraphQL introspection', () => {
    const { onUnlinkSpec } = renderTab({ state: A_LINKED_SPEC, specs: ONE_SPEC_LINKED });

    pickSource('GraphQL introspection');
    expect(onUnlinkSpec).toHaveBeenCalledTimes(1);
  });

  it('says a linked spec that is gone, with the way to the Spec tab', () => {
    renderTab({
      state: { ...A_LINKED_SPEC, schema: null },
      specs: { binding: { kind: 'missing', source: 'request' }, graphqlSpecs: [] },
    });

    expect(text('graphql-schema-spec-missing')).toBe('The linked spec no longer exists in this workspace.');
    expect(text('graphql-schema-spec-link')).toBe('Change in the Spec tab');
    expect(screen.queryByTestId('graphql-schema-summary')).toBeNull();
  });

  it('on a pick of the spec source with none linked, points at the Spec tab and counts nothing of the endpoint’s', () => {
    const { onUnlinkSpec } = renderTab({ state: AN_ANSWER, specs: ONE_SPEC_UNLINKED });
    expect(screen.getByTestId('graphql-schema-summary')).toBeTruthy();

    pickSource('Linked GraphQL spec');
    expect(text('graphql-schema-spec-link')).toBe('Link one in the Spec tab');
    expect(screen.queryByTestId('graphql-schema-summary')).toBeNull();
    expect(screen.queryByTestId('graphql-schema-introspect')).toBeNull();
    expect(onUnlinkSpec).not.toHaveBeenCalled();
  });

  it('where the workspace holds no GraphQL spec at all, says so in place of the pointer', () => {
    renderTab({ state: AN_ANSWER, specs: NO_SPECS });

    pickSource('Linked GraphQL spec');
    expect(screen.getByTestId('graphql-schema-spec-empty')).toBeTruthy();
    expect(screen.queryByTestId('graphql-schema-spec-link')).toBeNull();
  });
});

describe('why an introspection gave no schema, as the window says it', () => {
  const said = (failure: GraphqlIntrospectionFailure): string =>
    renderHook(() => introspectionFailureText(failure, useT())).result.current;

  it('writes its own sentence where the endpoint said nothing to print', () => {
    expect(said({ kind: 'no-answer' })).toBe('The host did not answer.');
    expect(said({ kind: 'no-schema' })).toBe('The answer holds no __schema.');
  });

  it('prints what the send, the status line, the server and the schema build said as it came', () => {
    expect(said({ kind: 'transport', message: 'ECONNREFUSED 127.0.0.1:3000' })).toBe('ECONNREFUSED 127.0.0.1:3000');
    expect(said({ kind: 'http', status: 403, statusText: 'Forbidden' })).toBe('HTTP 403 Forbidden');
    expect(said({ kind: 'http', status: 502, statusText: '' })).toBe('HTTP 502');
    expect(said({ kind: 'graphql-errors', messages: ['Introspection is disabled.', 'Try later.'] })).toBe(
      'Introspection is disabled. · Try later.',
    );
    expect(said({ kind: 'malformed', messages: ['types is not a list'] })).toBe('types is not a list');
  });
});
