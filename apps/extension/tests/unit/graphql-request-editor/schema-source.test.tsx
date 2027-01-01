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
 *   - a refresh reads the standing source again;
 *   - the tab, one column: the spec box (a pick links, its clear lets
 *     go, a link inherited from the collection is named in the empty
 *     box), the import as a link, and under the rule the turn to
 *     introspection or, once the endpoint answered, that it is in use
 *     with the press that fetches again (its hint the stamp, and the
 *     endpoint once the request writes another); what stands in the way
 *     is the card on top — a failed fetch, what the source leaves
 *     unread, a linked spec that is gone;
 *   - each failure kind as the window says it.
 */

// The spec box's open list measures itself.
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

  it('reads the linked spec again on a refresh', async () => {
    const { hook } = readSchema([]);
    hook.rerender({ url: ENDPOINT, binding: LINKED });
    const before = hook.result.current.schema;

    act(() => hook.result.current.refresh());
    expect(hook.result.current.schema).not.toBe(before);
    expect(hook.result.current.schema?.types.has('Order')).toBe(true);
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
  refresh: () => undefined,
  readAt: 0,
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
const card = (part: '' | '-sentence' | '-details' | '-retry'): HTMLElement | null =>
  screen.queryByTestId(`graphql-schema-tab-fault${part}`);

interface TabOver {
  state?: GraphqlSchemaState;
  specs?: GraphqlSpecBindingState;
  /** The request links the spec itself; false leaves the link to its collection, or none. */
  own?: boolean;
  url?: string;
  offered?: boolean;
  mayImport?: boolean;
}

function renderTab({
  state = NOTHING_YET,
  specs = NO_SPECS,
  own = specs.binding.kind !== 'unlinked',
  url = ENDPOINT,
  offered = true,
  mayImport = true,
}: TabOver) {
  const onIntrospect = vi.fn();
  const onLinkSpec = vi.fn();
  const onUnlinkSpec = vi.fn();
  const refresh = vi.fn();
  render(
    <GraphqlSchemaTab
      state={{ ...state, refresh }}
      specs={specs}
      specLink={own ? { specUid: A_SPEC.uid } : undefined}
      url={url}
      {...(offered ? { onIntrospect } : {})}
      blockedReason={null}
      onLinkSpec={onLinkSpec}
      onUnlinkSpec={onUnlinkSpec}
      {...(mayImport ? { onImportSchema: () => undefined } : {})}
    />,
  );
  return { onIntrospect, onLinkSpec, onUnlinkSpec, refresh };
}

/** Open the spec box and hand back its entries. */
function boxEntries(): HTMLElement[] {
  const list = screen.getByTestId('graphql-schema-spec');
  fireEvent.mouseDown(list.querySelector('.ant-select-selector') ?? list);
  return [...document.querySelectorAll<HTMLElement>('.ant-select-item-option')];
}

/** What the hint of the fetch-again press says: the stamp, then the press's own words. */
async function stamp(): Promise<string> {
  fireEvent.mouseEnter(screen.getByTestId('graphql-schema-introspect-again'));
  return (await screen.findByTestId('graphql-schema-stamp')).textContent ?? '';
}

describe("a GraphQL request's Schema tab and what its endpoint answers", () => {
  it('before any fetch offers the turn to introspection under the rule, the import as a link, and no card', () => {
    const { onIntrospect } = renderTab({});

    const server = screen.getByTestId('graphql-schema-tab-second');
    expect(server.textContent).toBe('Use GraphQL introspection');
    expect(server.previousElementSibling?.textContent).toBe('or');
    expect(text('graphql-schema-tab-import')).toBe('Import a GraphQL schema');
    expect(screen.queryByTestId('graphql-schema-in-use')).toBeNull();
    expect(card('')).toBeNull();

    fireEvent.click(screen.getByTestId('graphql-schema-introspect'));
    expect(onIntrospect).toHaveBeenCalledTimes(1);
  });

  it('has no import where the person may not make a spec', () => {
    renderTab({ mayImport: false });

    expect(screen.queryByTestId('graphql-schema-tab-import')).toBeNull();
    expect(screen.getByTestId('graphql-schema-introspect')).toBeTruthy();
  });

  it('says the answer is in use, with the press that fetches again and when the endpoint answered as its hint', async () => {
    const { onIntrospect } = renderTab({ state: AN_ANSWER });

    expect(text('graphql-schema-in-use')).toBe('Using GraphQL introspection');
    expect(screen.queryByTestId('graphql-schema-introspect')).toBeNull();
    const said = await stamp();
    expect(said).toMatch(/^Introspected .+Refresh$/);
    expect(said).not.toContain(' from ');

    fireEvent.click(screen.getByTestId('graphql-schema-introspect-again'));
    expect(onIntrospect).toHaveBeenCalledTimes(1);
  });

  it('names the endpoint the answer came from once the request writes another', async () => {
    renderTab({ state: AN_ANSWER, url: OTHER_ENDPOINT });

    expect(await stamp()).toMatch(new RegExp(`^Introspected .+ from ${ENDPOINT}Refresh$`));
  });

  it('names no endpoint for an answer kept before one was recorded', async () => {
    const { url: _url, ...kept } = AN_ANSWER.kept ?? { fetchedAt: '', introspection: null };
    renderTab({ state: { ...AN_ANSWER, kept }, url: OTHER_ENDPOINT });

    const said = await stamp();
    expect(said).toMatch(/^Introspected /);
    expect(said).not.toContain(' from ');
  });

  it('says a failed fetch as the card on top, fetches again on Try again, and keeps the earlier answer in use', () => {
    const { onIntrospect } = renderTab({
      state: { ...AN_ANSWER, failure: { kind: 'http', status: 500, statusText: 'Internal Server Error' } },
    });

    expect(card('-sentence')?.textContent).toBe('Could not load the GraphQL schema.');
    expect(card('-details')?.textContent).toBe('HTTP 500 Internal Server Error');
    expect(screen.getByTestId('graphql-schema-in-use')).toBeTruthy();

    fireEvent.click(card('-retry') ?? document.body);
    expect(onIntrospect).toHaveBeenCalledTimes(1);
  });

  it('has nothing to try on the card where the fetch is not offered', () => {
    renderTab({
      state: { ...NOTHING_YET, failure: { kind: 'no-answer' } },
      offered: false,
    });

    expect(card('-sentence')?.textContent).toBe('Could not load the GraphQL schema.');
    expect(card('-retry')).toBeNull();
  });

  it('spins the turn while a fetch is out', () => {
    renderTab({ state: { ...NOTHING_YET, introspecting: true } });

    expect(screen.getByTestId('graphql-schema-introspect').className).toContain('ant-btn-loading');
  });

  it('says what the answer leaves unread as the card', () => {
    renderTab({ state: { ...AN_ANSWER, problems: ['Type "Order" is defined twice.'] } });

    expect(card('-sentence')?.textContent).toBe('Some of the schema couldn’t be read.');
    expect(card('-details')?.textContent).toBe('Type "Order" is defined twice.');
  });
});

describe("a GraphQL request's Schema tab and a linked GraphQL spec", () => {
  it('names the linked spec in the box with its two presses, and offers the turn to introspection under the rule', () => {
    const { refresh } = renderTab({ state: A_LINKED_SPEC, specs: ONE_SPEC_LINKED });

    expect(text('graphql-schema-spec-box')).toContain('Shop schema');
    expect(screen.getByTestId('graphql-schema-spec-open')).toBeTruthy();
    expect(text('graphql-schema-tab-second')).toBe('Use GraphQL introspection');
    expect(screen.queryByTestId('graphql-schema-in-use')).toBeNull();
    expect(card('')).toBeNull();

    fireEvent.click(screen.getByTestId('graphql-schema-spec-refresh'));
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('links the spec picked in the box, each row saying what the spec is', () => {
    const { onLinkSpec } = renderTab({ state: AN_ANSWER, specs: ONE_SPEC_UNLINKED });

    const entry = boxEntries().find((row) => row.getAttribute('title') === 'Shop schema');
    expect(entry?.textContent).toBe('Shop schemaGraphQL');
    fireEvent.click(entry ?? document.body);
    expect(onLinkSpec).toHaveBeenCalledWith(A_SPEC.uid);
  });

  it('lets the linked spec go on the box’s clear', () => {
    const { onUnlinkSpec, onIntrospect } = renderTab({ state: A_LINKED_SPEC, specs: ONE_SPEC_LINKED });

    fireEvent.click(screen.getByTestId('graphql-schema-spec-box').querySelector('.ant-select-clear') ?? document.body);
    expect(onUnlinkSpec).toHaveBeenCalledTimes(1);
    expect(onIntrospect).not.toHaveBeenCalled();
  });

  it('lets the linked spec go, then fetches, on the turn to introspection', () => {
    const { onUnlinkSpec, onIntrospect } = renderTab({ state: A_LINKED_SPEC, specs: ONE_SPEC_LINKED });

    fireEvent.click(screen.getByTestId('graphql-schema-introspect'));
    expect(onUnlinkSpec).toHaveBeenCalledTimes(1);
    expect(onIntrospect).toHaveBeenCalledTimes(1);
  });

  it('names a link inherited from the collection in the empty box, and greys the turn: it is not the request’s to clear', () => {
    const { onUnlinkSpec, onIntrospect } = renderTab({
      state: A_LINKED_SPEC,
      specs: { binding: { ...LINKED, source: 'collection' }, graphqlSpecs: [A_SPEC] },
      own: false,
    });

    expect(text('graphql-schema-spec-box')).toContain('Inherited from the collection: Shop schema');
    expect(screen.queryByTestId('graphql-schema-spec-open')).toBeNull();
    const turn = screen.getByTestId('graphql-schema-introspect');
    expect(turn).toHaveProperty('disabled', true);
    fireEvent.click(turn);
    expect(onUnlinkSpec).not.toHaveBeenCalled();
    expect(onIntrospect).not.toHaveBeenCalled();
  });

  it('says what the linked spec leaves unread as the card, and reads the spec again on Try again', () => {
    const { refresh, onIntrospect } = renderTab({
      state: { ...A_LINKED_SPEC, problems: ['Type "Order" is defined twice.'] },
      specs: ONE_SPEC_LINKED,
    });

    expect(card('-sentence')?.textContent).toBe('Some of the schema couldn’t be read.');
    expect(card('-details')?.textContent).toBe('Type "Order" is defined twice.');

    fireEvent.click(card('-retry') ?? document.body);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(onIntrospect).not.toHaveBeenCalled();
  });

  it('says a linked spec that is gone as the card, with nothing to try and the turn to introspection still there', () => {
    const { onUnlinkSpec } = renderTab({
      state: { ...A_LINKED_SPEC, schema: null },
      specs: { binding: { kind: 'missing', source: 'request' }, graphqlSpecs: [] },
    });

    expect(card('-sentence')?.textContent).toBe('The linked spec no longer exists in this workspace.');
    expect(card('-details')).toBeNull();
    expect(card('-retry')).toBeNull();

    fireEvent.click(screen.getByTestId('graphql-schema-introspect'));
    expect(onUnlinkSpec).toHaveBeenCalledTimes(1);
  });

  it('where the workspace holds no GraphQL spec at all, says so in the open box with the way to Specs', () => {
    renderTab({ state: AN_ANSWER, specs: NO_SPECS });

    expect(boxEntries()).toEqual([]);
    expect(screen.getByTestId('graphql-schema-spec-empty')).toBeTruthy();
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
