// @vitest-environment jsdom
/**
 * A GraphQL request's schema fetch — a send by the query's road — in the
 * two tabs that draw it. Pins, each tab:
 *   - handed the fetch, the tab holds its press and a press runs it;
 *   - handed none — the send is not offered — the tab has no Introspect,
 *     no fetch again, no Try again and no line that asks for a URL to
 *     fetch with; that an answer is in use, and its other sources, stay;
 *   - handed the fetch where no place can send it now, every press of it
 *     stands greyed — the Schema tab says the place's reason beside its
 *     own, the explorer's stay silent (the Query button says it).
 */

import '../../helpers/monaco-page';
import '../../helpers/resize-observer';
// The Query tab's editor row reads the editor and keyboard settings off the registry.
import '@openheaders/ui/workbench/settings/schema';

import { type GraphqlSchema, parseDocument, readGraphqlSchemaSource } from '@openheaders/core/graphql';
import { buildEmptyGraphqlRequest } from '@openheaders/core/utils';
import { draftFromGraphqlRequest } from '@openheaders/ui/workbench/components/graphql-request-editor/draft';
import GraphqlQueryTab, {
  type GraphqlExplorerSources,
} from '@openheaders/ui/workbench/components/graphql-request-editor/GraphqlQueryTab';
import GraphqlSchemaTab from '@openheaders/ui/workbench/components/graphql-request-editor/GraphqlSchemaTab';
import type { GraphqlSchemaState } from '@openheaders/ui/workbench/components/graphql-request-editor/use-graphql-schema';
import type { GraphqlSpecBindingState } from '@openheaders/ui/workbench/components/graphql-request-editor/useGraphqlSpecBinding';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@openheaders/ui/workbench/components/shared/CodeEditor', () => ({
  default: ({ value }: { value?: string }) => <textarea data-testid="code-editor" value={value} readOnly />,
}));

// The explorer over a resolved schema stands as its header's one road.
vi.mock('@openheaders/ui/workbench/components/graphql-request-editor/GraphqlExplorer', () => ({
  default: ({ refresh }: { refresh: { ready: boolean; onRefresh: () => void } | null }) => (
    <button
      type="button"
      data-testid="explorer-refresh"
      disabled={refresh === null || !refresh.ready}
      onClick={refresh?.onRefresh}
    />
  ),
  GraphqlExplorerStrip: () => null,
}));

afterEach(cleanup);

const ENDPOINT = 'https://api.openheaders.io/graphql';
const NEEDS_URL = 'Enter the endpoint URL first.';
const PLACE_REASON = 'The desktop app is not running.';

const NO_SPEC_LINKED: GraphqlSpecBindingState = { binding: { kind: 'unlinked' }, graphqlSpecs: [] };

const NO_SCHEMA_YET: GraphqlSchemaState = {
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

const DRAFT = draftFromGraphqlRequest(
  buildEmptyGraphqlRequest({ uid: 'gql00001', path: 'requests/shop-col00001/orders-gql00001', name: 'Orders' }),
);

function aSchema(): GraphqlSchema {
  const { schema } = readGraphqlSchemaSource('type Query { orders: [String] }').result;
  if (schema === null) throw new Error('the schema source did not build');
  return schema;
}

describe("a GraphQL request's schema fetch in the Schema tab", () => {
  const tab = (
    onIntrospect: (() => void) | undefined,
    hasUrl = true,
    blockedReason: string | null = null,
    state: GraphqlSchemaState = NO_SCHEMA_YET,
  ) => (
    <GraphqlSchemaTab
      state={state}
      specs={NO_SPEC_LINKED}
      specLink={undefined}
      url={hasUrl ? ENDPOINT : ''}
      onIntrospect={onIntrospect}
      blockedReason={blockedReason}
      onLinkSpec={() => undefined}
      onUnlinkSpec={() => undefined}
    />
  );

  it('is a press that runs it, where the fetch is handed in', () => {
    const onIntrospect = vi.fn();
    render(tab(onIntrospect));

    fireEvent.click(screen.getByTestId('graphql-schema-introspect'));
    expect(onIntrospect).toHaveBeenCalledTimes(1);
  });

  it('is absent where none is handed in, and that the endpoint’s answer is in use stays', () => {
    render(tab(undefined));
    expect(screen.queryByTestId('graphql-schema-introspect')).toBeNull();
    cleanup();

    const answered: GraphqlSchemaState = {
      ...NO_SCHEMA_YET,
      schema: aSchema(),
      kept: { fetchedAt: '2026-12-01T10:00:00.000Z', url: ENDPOINT, introspection: {} },
    };
    render(tab(undefined, true, null, answered));
    expect(screen.getByTestId('graphql-schema-in-use').textContent).toBe('Using GraphQL introspection');
    expect(screen.queryByTestId('graphql-schema-introspect')).toBeNull();
    expect(screen.queryByTestId('graphql-schema-introspect-again')).toBeNull();
    cleanup();

    const onIntrospect = vi.fn();
    render(tab(onIntrospect, true, null, answered));
    fireEvent.click(screen.getByTestId('graphql-schema-introspect-again'));
    expect(onIntrospect).toHaveBeenCalledTimes(1);
  });

  it('asks for a URL only where a fetch could use one', () => {
    render(tab(() => undefined, false));
    expect(screen.getByText(NEEDS_URL)).toBeTruthy();
    cleanup();

    render(tab(undefined, false));
    expect(screen.queryByText(NEEDS_URL)).toBeNull();
  });

  it('is greyed where no place can send it, with the place’s own reason beside it', () => {
    const onIntrospect = vi.fn();
    render(tab(onIntrospect, true, PLACE_REASON));

    expect(screen.getByTestId('graphql-schema-introspect')).toHaveProperty('disabled', true);
    expect(screen.getByTestId('graphql-schema-blocked').textContent).toBe(PLACE_REASON);
    fireEvent.click(screen.getByTestId('graphql-schema-introspect'));
    expect(onIntrospect).not.toHaveBeenCalled();
    cleanup();

    // No fetch offered: no reason to give for one.
    render(tab(undefined, true, PLACE_REASON));
    expect(screen.queryByTestId('graphql-schema-blocked')).toBeNull();
  });
});

describe("a GraphQL request's schema fetch in the Query tab's explorer", () => {
  const sources = (over: Partial<GraphqlExplorerSources>): GraphqlExplorerSources => ({
    canIntrospect: true,
    blocked: false,
    introspecting: false,
    refreshable: true,
    error: null,
    onUseSpec: () => undefined,
    ...over,
  });
  const tab = (over: Partial<GraphqlExplorerSources>, schema: GraphqlSchema | null = null) => (
    <GraphqlQueryTab
      draft={DRAFT}
      setDraft={() => undefined}
      parsed={parseDocument(DRAFT.query)}
      schema={schema}
      sources={sources(over)}
      explorerCollapsed={false}
      onExplorerCollapsedChange={() => undefined}
    />
  );

  it('is the empty explorer’s Introspect, where the fetch is handed in', () => {
    const onIntrospect = vi.fn();
    render(tab({ onIntrospect }));

    fireEvent.click(screen.getByTestId('graphql-explorer-introspect'));
    expect(onIntrospect).toHaveBeenCalledTimes(1);
  });

  it('is a line that asks for the URL until one is set, where the fetch is handed in', () => {
    render(tab({ onIntrospect: () => undefined, canIntrospect: false }));

    expect(screen.getByTestId('graphql-explorer-hint')).toBeTruthy();
    expect(screen.queryByTestId('graphql-explorer-introspect')).toBeNull();
  });

  it('is neither the press nor the line where none is handed in, and Use a GraphQL spec stays', () => {
    render(tab({}));
    expect(screen.queryByTestId('graphql-explorer-introspect')).toBeNull();
    expect(screen.queryByTestId('graphql-explorer-hint')).toBeNull();
    expect(screen.getByTestId('graphql-explorer-spec')).toBeTruthy();
    cleanup();

    render(tab({ canIntrospect: false }));
    expect(screen.queryByTestId('graphql-explorer-hint')).toBeNull();
  });

  it('is a failed fetch’s Try again, only where the fetch is handed in; the failure stays said', () => {
    const onIntrospect = vi.fn();
    render(tab({ onIntrospect, error: 'HTTP 500' }));
    fireEvent.click(screen.getByTestId('graphql-explorer-retry'));
    expect(onIntrospect).toHaveBeenCalledTimes(1);
    cleanup();

    render(tab({ error: 'HTTP 500' }));
    expect(screen.getByTestId('graphql-explorer-error')).toBeTruthy();
    expect(screen.queryByTestId('graphql-explorer-retry')).toBeNull();
  });

  it('is the explorer’s Refresh over a fetched schema, only where the fetch is handed in', () => {
    const onIntrospect = vi.fn();
    render(tab({ onIntrospect }, aSchema()));
    fireEvent.click(screen.getByTestId('explorer-refresh'));
    expect(onIntrospect).toHaveBeenCalledTimes(1);
    cleanup();

    render(tab({}, aSchema()));
    expect(screen.getByTestId('explorer-refresh')).toHaveProperty('disabled', true);
    cleanup();

    render(tab({ onIntrospect, refreshable: false }, aSchema()));
    expect(screen.getByTestId('explorer-refresh')).toHaveProperty('disabled', true);
  });

  it('is greyed, each press of it, where no place can send it', () => {
    const onIntrospect = vi.fn();
    render(tab({ onIntrospect, blocked: true }));
    expect(screen.getByTestId('graphql-explorer-introspect')).toHaveProperty('disabled', true);
    cleanup();

    render(tab({ onIntrospect, blocked: true, error: 'HTTP 500' }));
    expect(screen.getByTestId('graphql-explorer-retry')).toHaveProperty('disabled', true);
    cleanup();

    render(tab({ onIntrospect, blocked: true }, aSchema()));
    expect(screen.getByTestId('explorer-refresh')).toHaveProperty('disabled', true);
    cleanup();

    // Its Refresh waits for an endpoint as well.
    render(tab({ onIntrospect, canIntrospect: false }, aSchema()));
    expect(screen.getByTestId('explorer-refresh')).toHaveProperty('disabled', true);
    expect(onIntrospect).not.toHaveBeenCalled();
  });
});
