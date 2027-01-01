// @vitest-environment jsdom
/**
 * A GraphQL request's "Import a GraphQL schema" — the link under the
 * spec box in the Schema tab, and one of the two sources under the rule
 * in the Query tab's empty explorer. Pins, each place:
 *   - handed the import, the control is drawn and a press opens the
 *     file picker;
 *   - handed none — the person may not make a spec — the control is
 *     absent, and what stands beside it stays.
 * And the editor hands the import on only for who may make a spec.
 */

import '../../helpers/monaco-page';
import '../../helpers/resize-observer';
// The Query tab's editor row reads the editor and keyboard settings off the registry.
import '@openheaders/ui/workbench/settings/schema';

import { parseDocument } from '@openheaders/core/graphql';
import { buildEmptyGraphqlRequest } from '@openheaders/core/utils';
import { AwarenessIdentityProvider } from '@openheaders/ui/shared/awareness';
import { DocsNavProvider } from '@openheaders/ui/shared/docs/use-docs-nav';
import { draftFromGraphqlRequest } from '@openheaders/ui/workbench/components/graphql-request-editor/draft';
import GraphqlQueryTab, {
  type GraphqlExplorerSources,
} from '@openheaders/ui/workbench/components/graphql-request-editor/GraphqlQueryTab';
import GraphqlRequestEditor from '@openheaders/ui/workbench/components/graphql-request-editor/GraphqlRequestEditor';
import GraphqlSchemaTab from '@openheaders/ui/workbench/components/graphql-request-editor/GraphqlSchemaTab';
import type { GraphqlSchemaState } from '@openheaders/ui/workbench/components/graphql-request-editor/use-graphql-schema';
import type { GraphqlSpecBindingState } from '@openheaders/ui/workbench/components/graphql-request-editor/useGraphqlSpecBinding';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { App } from 'antd';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resolveWorkbenchIdentity } from '@/host/surface-identity-resolvers';
import { InAShownWorkspace, seatAPersonWhoMaySave, unseatThePerson } from '../../helpers/save-seating';

// The document's editor is Monaco; the controls under test sit beside it.
vi.mock('@openheaders/ui/workbench/components/shared/CodeEditor', () => ({
  default: ({ value }: { value?: string }) => <textarea data-testid="code-editor" value={value} readOnly />,
}));

vi.mock('@openheaders/ui/shared/hooks/readers/useRequests', () => ({
  useRequests: () => ({
    collections: [],
    collectionTrees: [],
    folders: [],
    updateGraphqlRequest: vi.fn(),
    executeGraphql: vi.fn(),
  }),
}));

vi.mock('@openheaders/ui/shared/hooks/readers/useSpecs', () => ({ useSpecs: () => [] }));

vi.mock('@openheaders/ui/shared/hooks/readers/useLiveWorkflows', () => ({
  useLiveWorkflows: () => ({ workflows: [] }),
}));

const testIdentity = resolveWorkbenchIdentity();

beforeEach(seatAPersonWhoMaySave);

afterEach(() => {
  cleanup();
  unseatThePerson();
});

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

const NO_SPEC_LINKED: GraphqlSpecBindingState = { binding: { kind: 'unlinked' }, graphqlSpecs: [] };

const ORDERS = buildEmptyGraphqlRequest({
  uid: 'gql00001',
  path: 'requests/shop-col00001/orders-gql00001',
  name: 'Orders',
});

const DRAFT = draftFromGraphqlRequest(ORDERS);

describe("a GraphQL request's Import a GraphQL schema", () => {
  describe('in the Schema tab', () => {
    const tab = (onImportSchema?: () => void) => (
      <GraphqlSchemaTab
        state={NO_SCHEMA_YET}
        specs={NO_SPEC_LINKED}
        specLink={undefined}
        url="https://api.openheaders.io/graphql"
        blockedReason={null}
        onIntrospect={() => undefined}
        onLinkSpec={() => undefined}
        onUnlinkSpec={() => undefined}
        onImportSchema={onImportSchema}
      />
    );

    it('is drawn as a link under the box where the import is handed in, and a press opens the file picker', () => {
      const onImportSchema = vi.fn();
      render(tab(onImportSchema));

      const link = screen.getByTestId('graphql-schema-tab-import');
      expect(link.textContent).toBe('Import a GraphQL schema');
      fireEvent.click(link);
      expect(onImportSchema).toHaveBeenCalledTimes(1);
    });

    it('is absent where no import is handed in, and Introspect stands on the line alone', () => {
      render(tab());

      expect(screen.getByTestId('graphql-schema-introspect')).toBeTruthy();
      expect(screen.queryByTestId('graphql-schema-tab-import')).toBeNull();
      expect(screen.queryByTestId('graphql-schema-tab-or')).toBeNull();
    });
  });

  describe("in the Query tab's empty explorer", () => {
    const sources = (onImportSchema?: () => void): GraphqlExplorerSources => ({
      canIntrospect: true,
      blocked: false,
      introspecting: false,
      onIntrospect: () => undefined,
      refreshable: false,
      error: null,
      onUseSpec: () => undefined,
      onImportSchema,
    });
    const tab = (onImportSchema?: () => void) => (
      <GraphqlQueryTab
        draft={DRAFT}
        setDraft={() => undefined}
        parsed={parseDocument(DRAFT.query)}
        schema={null}
        sources={sources(onImportSchema)}
        explorerCollapsed={false}
        onExplorerCollapsedChange={() => undefined}
      />
    );

    it('is one of the two sources where the import is handed in, and a press opens the file picker', () => {
      const onImportSchema = vi.fn();
      render(tab(onImportSchema));

      expect(screen.getByTestId('graphql-explorer-spec')).toBeTruthy();
      fireEvent.click(screen.getByTestId('graphql-explorer-import'));
      expect(onImportSchema).toHaveBeenCalledTimes(1);
    });

    it('is absent where no import is handed in, and Use a GraphQL spec stays', () => {
      render(tab());

      expect(screen.getByTestId('graphql-explorer-spec')).toBeTruthy();
      expect(screen.queryByTestId('graphql-explorer-import')).toBeNull();
    });
  });

  describe("handed on by the request's tab, which opens on its Query tab", () => {
    const editor = (mayImportSpec: boolean) => (
      <App>
        <AwarenessIdentityProvider value={testIdentity}>
          <DocsNavProvider>
            <InAShownWorkspace>
              <GraphqlRequestEditor
                entity={ORDERS}
                workspaceId="ws-shown"
                mayImportSpec={mayImportSpec}
                maySaveResponse
                maySendAtServer
              />
            </InAShownWorkspace>
          </DocsNavProvider>
        </AwarenessIdentityProvider>
      </App>
    );

    it('is in the empty explorer for who may make a spec', () => {
      render(editor(true));

      expect(screen.getByTestId('graphql-explorer-import')).toBeTruthy();
    });

    it('is not in the empty explorer for who may not, and Use a GraphQL spec still is', () => {
      render(editor(false));

      expect(screen.getByTestId('graphql-explorer-spec')).toBeTruthy();
      expect(screen.queryByTestId('graphql-explorer-import')).toBeNull();
    });
  });
});
