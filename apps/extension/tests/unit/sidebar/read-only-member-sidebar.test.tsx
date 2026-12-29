// @vitest-environment jsdom
/**
 * The sidebar mounted for a read-only member of the shown workspace, and
 * for the same person made an owner with the sidebar still mounted.
 *
 * The sidebar is the real one: its one read of the acts held, the two
 * offers tables, every builder, menu, section and row. The workspace's
 * data is handed in through the reader hooks; the person is seated
 * through the page's own identity mirror, as the worker's kept word and
 * the page's workspace list seat them.
 *
 * Pins, for a read-only member:
 *   - every row is there and opens;
 *   - no "+" anywhere in the HTTP Rules view, and the system templates —
 *     each a new rule made from it — are absent;
 *   - a row's menu holds Export and neither Rename nor Delete; F2 opens
 *     no name field and Delete removes nothing;
 *   - no row can be dragged;
 *   - the API Requests "+" keeps the new request, and loses Import,
 *     New Collection and the sample collection; API specs and mocks have
 *     no "+";
 *   - Workflows has no "+".
 * Made an owner, with nothing mounted again: each of them is back.
 */

import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import { clearIdentitySnapshot, WORKSPACE_ACTS } from '@openheaders/core/identity';
import type { SyntheticIdentityRecord } from '@openheaders/core/types';
import { DEFAULT_LOCALE, getTranslator } from '@openheaders/i18n';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { App as AntApp } from 'antd';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { subscribers, shown } = vi.hoisted(() => {
  const ruleCollection = { uid: 'col00001', name: 'Staging overrides', path: 'rules/staging-col00001' };
  const rule = {
    schemaVersion: 5,
    uid: 'rultoken',
    path: `${ruleCollection.path}/chaos-fldchaos/bearer-rultoken`,
    name: 'Bearer token',
    type: 'header',
    enabled: true,
    published: true,
    conditions: [{ uid: 'cnd00001', type: 'request-domains', values: ['api.openheaders.io'] }],
    action: {
      requestHeaders: [{ uid: 'hmd00001', operation: 'override', headerName: 'X-Tenant', value: 'acme' }],
      responseHeaders: [],
    },
  };
  const templateCollection = { uid: 'tcl00001', name: 'Team templates', path: 'templates/team-tcl00001' };
  const requestCollection = { uid: 'rcl00001', name: 'Billing API', path: 'requests/billing-rcl00001' };
  return {
    subscribers: new Map<string, Array<(payload: unknown) => void>>(),
    shown: {
      /** The workspace the sidebar shows — the team's, set once the suite's helpers are in. */
      workspaceId: '',
      rule,
      rules: {
        rules: [rule],
        localCollections: [ruleCollection],
        localCollectionTrees: [
          {
            ...ruleCollection,
            tree: [
              {
                type: 'folder',
                uid: 'fldchaos',
                name: 'Chaos',
                path: `${ruleCollection.path}/chaos-fldchaos`,
                children: [
                  { type: 'rule', uid: rule.uid, name: rule.name, path: rule.path, ruleType: 'header', enabled: true },
                ],
              },
            ],
          },
        ],
        pauseMarkers: new Map(),
        pausedUids: new Set<string>(),
        templateCollections: [templateCollection],
        templateCollectionTrees: [
          {
            ...templateCollection,
            tree: [
              {
                type: 'template',
                uid: 'tplauth1',
                name: 'Tenant header',
                path: `${templateCollection.path}/tenant-tplauth1`,
                ruleType: 'header',
                icon: '',
              },
            ],
          },
        ],
      },
      requests: {
        requests: [],
        grpcRequests: [],
        websocketRequests: [],
        mqttRequests: [],
        graphqlRequests: [],
        collections: [requestCollection],
        collectionTrees: [
          {
            ...requestCollection,
            tree: [
              {
                type: 'request',
                uid: 'reqlist1',
                name: 'List invoices',
                path: `${requestCollection.path}/list-reqlist1`,
                method: 'GET',
              },
            ],
          },
        ],
      },
      environments: [{ schemaVersion: 5, uid: 'envstage', name: 'Staging', variables: [] }],
      workflows: [
        {
          schemaVersion: 5,
          uid: 'wflsign1',
          path: 'live-workflows/sign-in-wflsign1',
          name: 'Sign in',
          enabled: true,
          published: true,
          steps: [{ uid: 'stp00001', id: 'step1', requestUid: 'reqlist1', captures: [] }],
          refresh: { kind: 'manual' },
        },
      ],
      mocks: [
        {
          schemaVersion: 5,
          uid: 'mock0001',
          path: 'mocks/notes-mock0001',
          name: 'Notes',
          key: 'notes',
          port: 8141,
          allowedOrigins: [],
          routes: [],
        },
      ],
      specs: [
        {
          schemaVersion: 5,
          uid: 'spec0001',
          path: 'specs/billing-spec0001',
          name: 'Billing spec',
          format: 'openapi-3.1',
          rootFileUid: 'file0001',
          files: [{ uid: 'file0001', fileName: 'openapi.yaml', content: 'openapi: 3.1.0\n' }],
        },
      ],
    },
  };
});

// The page's bridge: the workspace list's first read never answers, so
// the workspace mirror holds a list only once a broadcast carries one.
vi.mock('@openheaders/core/bridge', async (importActual) => ({
  ...(await importActual<typeof import('@openheaders/core/bridge')>()),
  hostBridge: {
    call: vi.fn(() => new Promise(() => undefined)),
    subscribe: vi.fn((type: string, handler: (payload: unknown) => void) => {
      subscribers.set(type, [...(subscribers.get(type) ?? []), handler]);
      return () => {
        subscribers.set(
          type,
          (subscribers.get(type) ?? []).filter((h) => h !== handler),
        );
      };
    }),
    broadcast: vi.fn(),
    presence: vi.fn(),
  },
}));

// ── The workspace's data, as the workbench's readers hand it to the sidebar ──

const write = () => vi.fn(async () => null);

vi.mock('@openheaders/ui/shared/hooks/readers/useRules', () => ({
  useRules: () => ({
    ...shown.rules,
    activeWorkspaceId: shown.workspaceId,
    togglePause: vi.fn(),
    clearPauseOverride: vi.fn(),
    clearNestedPauseOverrides: vi.fn(),
    updateLocalRule: write(),
    deleteLocalCollection: write(),
    createLocalFolder: write(),
    renameLocalFolder: write(),
    deleteLocalFolder: write(),
    renameLocalCollection: write(),
    createLocalCollection: write(),
    deleteTemplate: write(),
    updateTemplate: write(),
    createTemplateCollection: write(),
    renameTemplateCollection: write(),
    deleteTemplateCollection: write(),
    createTemplateFolder: write(),
    renameTemplateFolder: write(),
    deleteTemplateFolder: write(),
  }),
}));
vi.mock('@openheaders/ui/shared/hooks/readers/useRequests', () => ({
  useRequests: () => ({
    ...shown.requests,
    updateRequest: write(),
    deleteRequest: write(),
    updateGrpcRequest: write(),
    deleteGrpcRequest: write(),
    updateWebSocketRequest: write(),
    deleteWebSocketRequest: write(),
    updateMqttRequest: write(),
    deleteMqttRequest: write(),
    updateGraphqlRequest: write(),
    deleteGraphqlRequest: write(),
    createCollection: write(),
    renameCollection: write(),
    deleteCollection: write(),
    createFolder: write(),
    renameFolder: write(),
    deleteFolder: write(),
  }),
}));
vi.mock('@openheaders/ui/shared/hooks/readers/useEnvironments', () => ({
  useEnvironments: () => ({
    environments: shown.environments,
    activeEnvironmentId: null,
    defaultEnvironmentId: null,
    createEnvironment: write(),
    renameEnvironment: write(),
    deleteEnvironment: write(),
    setDefaultEnvironment: write(),
  }),
}));
vi.mock('@openheaders/ui/shared/hooks/readers/useLiveVariables', () => ({
  useLiveVariables: () => ({ variables: [] }),
}));
vi.mock('@openheaders/ui/shared/hooks/readers/useLiveWorkflows', () => ({
  useLiveWorkflows: () => ({
    workflows: shown.workflows,
    refreshNow: write(),
    updateWorkflow: write(),
    deleteWorkflow: write(),
  }),
}));
vi.mock('@openheaders/ui/shared/hooks/readers/useLiveCache', () => ({
  useAllLiveCaches: () => ({ byWorkflowUid: {} }),
}));
vi.mock('@openheaders/ui/shared/hooks/readers/useResponseExamples', () => ({
  useResponseExamplesByRequest: () => new Map(),
}));
vi.mock('@openheaders/ui/shared/hooks/readers/useGrpcResponseExamples', () => ({
  useGrpcResponseExamplesByRequest: () => new Map(),
}));
vi.mock('@openheaders/ui/shared/hooks/readers/useWsResponseExamples', () => ({
  useWsResponseExamplesByRequest: () => new Map(),
}));
vi.mock('@openheaders/ui/shared/hooks/readers/useMqttResponseExamples', () => ({
  useMqttResponseExamplesByRequest: () => new Map(),
}));
vi.mock('@openheaders/ui/shared/hooks/readers/useMocks', () => ({ useMocks: () => shown.mocks }));
vi.mock('@openheaders/ui/shared/hooks/readers/useSpecs', () => ({ useSpecs: () => shown.specs }));
vi.mock('@openheaders/ui/workbench/components/specs/use-spec-drift', () => ({
  useDriftedSpecUids: () => new Set<string>(),
}));
vi.mock('@openheaders/ui/workbench/components/mock/use-running-mocks', () => ({
  useOwnRunningMocks: () => [],
  useMockAddresses: () => new Map<string, string>(),
}));
vi.mock('@openheaders/ui/shared/hooks/variables/useVariableResolver', () => ({
  useVariableResolver: () => ({ resolve: () => undefined, resolveScopedWithDiagnostics: () => undefined }),
}));
vi.mock('@openheaders/ui/workbench/services/env-switcher', () => ({
  useEnvSwitcher: () => ({ pickActiveEnvironment: vi.fn() }),
}));
// Delete asks nothing first: the suite reads whether the delete was reached.
vi.mock('@openheaders/ui/workbench/settings/hooks', () => ({ useSettingValue: () => false }));
vi.mock('@openheaders/ui/shared/hooks/mutators/useRuleMutator', () => ({
  useRuleMutator: () => ({ toggleRule: vi.fn(async () => ({ ok: true })) }),
}));
vi.mock('@openheaders/ui/shared/hooks/mutators/useFolderMutator', () => ({
  useFolderMutator: () => ({ moveFolder: vi.fn(async () => ({ ok: true })) }),
}));
vi.mock('@openheaders/ui/shared/hooks/mutators/useRequestFolderMutator', () => ({
  useRequestFolderMutator: () => ({ moveRequestFolder: vi.fn(async () => ({ ok: true })) }),
}));
vi.mock('@openheaders/ui/shared/hooks/mutators/useTemplateFolderMutator', () => ({
  useTemplateFolderMutator: () => ({ moveTemplateFolder: vi.fn(async () => ({ ok: true })) }),
}));
vi.mock('@openheaders/ui/shared/hooks/mutators/useTreeMoveMutator', () => ({
  useTreeMoveMutator: () => ({
    moveLeaf: vi.fn(async () => ({ ok: true })),
    moveCollection: vi.fn(async () => ({ ok: true })),
  }),
}));
vi.mock('@openheaders/ui/workbench/hooks/useCopyRequestSnippet', () => ({ useCopyRequestSnippet: () => vi.fn() }));
vi.mock('@openheaders/ui/workbench/hooks/useConvertRequestToGraphql', () => ({
  useConvertRequestToGraphql: () => vi.fn(),
}));
vi.mock('@openheaders/ui/workbench/components/live/CreateWorkflowFromRequestsModal', () => ({ default: () => null }));

import { disposeActiveExtensionWorkspaceSyncMirror } from '@openheaders/ui/context';
import { AwarenessIdentityProvider } from '@openheaders/ui/shared/awareness';
import Sidebar, { type SidebarView } from '@openheaders/ui/workbench/components/sidebar/Sidebar';
import { resolveWorkbenchIdentity } from '@/host/surface-identity-resolvers';
import { installBackingStorage } from '../../helpers/chrome-storage-backing';
import {
  A_READERS,
  OWN_WORKSPACE,
  seedBrowserJoinedToTheTeam,
  settled,
  TEAM_ORG,
  TEAM_WORKSPACE,
  theWorkerKeeps,
  workspaceListBroadcast,
  workspaceOf,
} from '../../helpers/said-acts';

const t = getTranslator(DEFAULT_LOCALE);
const identity = resolveWorkbenchIdentity();
shown.workspaceId = TEAM_WORKSPACE;

/** The draggable rows measure themselves; jsdom lays nothing out. */
class ResizeObserverStub implements ResizeObserver {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

const RENAME = t('workbench.sidebar.menu.rename');
const DELETE = t('workbench.sidebar.menu.delete');
const EXPORT = t('workbench.sidebar.menu.export');
const SYSTEM_TEMPLATES = t('workbench.sidebar.templates.systemGroup');

const RULE_ROW = `rule-${shown.rule.uid}`;
const EVERY_SECTION = {
  rules: true,
  templates: true,
  environments: true,
  'api-requests': true,
  specs: true,
  mocks: true,
  workflows: true,
};
const EVERY_CONTAINER = new Set(['col-col00001', 'folder-fldchaos', 'tpl-col-tcl00001', 'req-col-rcl00001']);

let record: SyntheticIdentityRecord;
let onDeleteRule: ReturnType<typeof vi.fn<(uid: string) => void>>;
let onSelectRule: ReturnType<typeof vi.fn<(uid: string) => void>>;

function mountSidebar(view: SidebarView): HTMLElement {
  const { container } = render(
    <AwarenessIdentityProvider value={identity}>
      <AntApp>
        <Sidebar
          view={view}
          info={{ title: 'Sidebar', summary: 'The tree of the shown workspace.' }}
          onSelectRule={onSelectRule}
          onCreateRule={vi.fn()}
          onDeleteRule={onDeleteRule}
          onExportEntity={vi.fn()}
          onCreateWorkflow={vi.fn()}
          onCreateRequest={vi.fn()}
          onCreateRequestOfKind={vi.fn()}
          onAddSampleCollection={vi.fn(async () => undefined)}
          onImport={vi.fn()}
          onHide={vi.fn()}
          expandedKeys={EVERY_CONTAINER}
          setExpandedKeys={vi.fn()}
          sectionsExpanded={EVERY_SECTION}
          setSectionsExpanded={vi.fn()}
        />
      </AntApp>
    </AwarenessIdentityProvider>,
  );
  return container;
}

/** The worker's broadcast of the list the page shows: the team's workspace and one of the device's own. */
function theListArrives(): void {
  const payload = workspaceListBroadcast(
    [workspaceOf(TEAM_WORKSPACE, TEAM_ORG.id), workspaceOf(OWN_WORKSPACE, record.org.id)],
    TEAM_WORKSPACE,
  );
  for (const handler of subscribers.get('syncBroadcast') ?? []) handler(payload);
}

async function reached(): Promise<void> {
  await act(settled);
}

/** The server says the person holds every act of the workspace — with the sidebar still mounted. */
async function madeAnOwner(): Promise<void> {
  await act(() => theWorkerKeeps(WORKSPACE_ACTS));
  await reached();
}

const row = (container: HTMLElement, id: string): HTMLElement => {
  const found = container.querySelector<HTMLElement>(`[data-item-id="${id}"]`);
  if (found === null) throw new Error(`no row ${id}`);
  return found;
};
const plusCount = (container: HTMLElement): number => container.querySelectorAll('.anticon-plus').length;
const draggableRows = (container: HTMLElement): number =>
  container.querySelectorAll('[aria-roledescription="draggable"]').length;
const tree = (container: HTMLElement): HTMLElement => {
  const found = container.querySelector<HTMLElement>('.rules-sidebar-content');
  if (found === null) throw new Error('no tree');
  return found;
};

/** Open a leaf row's menu and resolve the entries it holds. */
async function menuOf(container: HTMLElement, id: string): Promise<string[]> {
  const trigger = row(container, id).querySelector('.rules-sidebar-item-menu');
  if (trigger === null) return [];
  fireEvent.click(trigger);
  const menu = await waitFor(() => {
    const open = document.querySelector<HTMLElement>('.ant-dropdown:not(.ant-dropdown-hidden) .ant-dropdown-menu');
    if (open === null) throw new Error('the menu did not open');
    return open;
  });
  const entries = within(menu)
    .getAllByRole('menuitem')
    .map((entry) => entry.textContent ?? '');
  fireEvent.keyDown(menu, { key: 'Escape' });
  return entries;
}

beforeEach(async () => {
  vi.stubGlobal('ResizeObserver', ResizeObserverStub);
  installBackingStorage();
  clearIdentitySnapshot();
  disposeActiveExtensionWorkspaceSyncMirror();
  subscribers.clear();
  onDeleteRule = vi.fn<(uid: string) => void>();
  onSelectRule = vi.fn<(uid: string) => void>();
  registerCapability('pageIdentityRealm', () => true);
  record = await seedBrowserJoinedToTheTeam();
  await theWorkerKeeps(A_READERS);
});

afterEach(() => {
  cleanup();
  unregisterCapability('pageIdentityRealm');
  clearIdentitySnapshot();
});

describe('the HTTP Rules view', () => {
  it('keeps every row for a read-only member, and each opens', async () => {
    const container = mountSidebar('http-rules');
    act(theListArrives);
    await reached();

    for (const name of ['Staging overrides', 'Chaos', 'Bearer token', 'Team templates', 'Tenant header', 'Staging']) {
      expect(screen.getByText(name)).toBeTruthy();
    }
    fireEvent.click(row(container, RULE_ROW));
    expect(onSelectRule).toHaveBeenCalledWith(shown.rule.uid);
  });

  it('has no "+" and no system template for a read-only member; both are back for an owner', async () => {
    const container = mountSidebar('http-rules');
    act(theListArrives);
    await reached();

    expect(plusCount(container)).toBe(0);
    expect(screen.queryByText(SYSTEM_TEMPLATES)).toBeNull();

    await madeAnOwner();

    await waitFor(() => expect(screen.getByText(SYSTEM_TEMPLATES)).toBeTruthy());
    expect(plusCount(container)).toBeGreaterThan(0);
  });

  it("holds Export and neither Rename nor Delete in a row's menu; an owner's holds all three", async () => {
    const container = mountSidebar('http-rules');
    act(theListArrives);
    await reached();

    const asAReader = await menuOf(container, RULE_ROW);
    expect(asAReader).toContain(EXPORT);
    expect(asAReader).not.toContain(RENAME);
    expect(asAReader).not.toContain(DELETE);

    await madeAnOwner();

    const asAnOwner = await menuOf(container, RULE_ROW);
    expect(asAnOwner).toEqual(expect.arrayContaining([RENAME, EXPORT, DELETE]));
  });

  it('does nothing on F2 and on Delete for a read-only member; both act for an owner', async () => {
    const container = mountSidebar('http-rules');
    act(theListArrives);
    await reached();
    fireEvent.click(row(container, RULE_ROW));

    fireEvent.keyDown(tree(container), { key: 'F2' });
    fireEvent.keyDown(tree(container), { key: 'Delete' });

    expect(container.querySelector('.rules-sidebar-rename-input')).toBeNull();
    expect(onDeleteRule).not.toHaveBeenCalled();

    await madeAnOwner();
    fireEvent.keyDown(tree(container), { key: 'Delete' });
    fireEvent.keyDown(tree(container), { key: 'F2' });

    expect(onDeleteRule).toHaveBeenCalledWith(shown.rule.uid);
    expect(container.querySelector('.rules-sidebar-rename-input')).not.toBeNull();
  });

  it("lets no row be dragged by a read-only member; an owner's rows can be", async () => {
    const container = mountSidebar('http-rules');
    act(theListArrives);
    await reached();

    expect(draggableRows(container)).toBe(0);

    await madeAnOwner();

    await waitFor(() => expect(draggableRows(container)).toBeGreaterThan(0));
  });
});

describe('the API Requests view', () => {
  it('keeps the "+" that starts a request, and no other, for a read-only member', async () => {
    const container = mountSidebar('api-requests');
    act(theListArrives);
    await reached();

    expect(screen.getByText('List invoices')).toBeTruthy();
    expect(screen.getByTestId('sidebar-create-request')).toBeTruthy();
    expect(screen.queryByTestId('sidebar-create-spec')).toBeNull();
    expect(screen.queryByTestId('sidebar-create-mock')).toBeNull();
    // The view's own "+" and the section's: the same menu twice, and nothing else.
    expect(plusCount(container)).toBe(2);

    fireEvent.click(screen.getByTestId('sidebar-create-request'));
    await waitFor(() => expect(screen.getByText(t('workbench.sidebar.menu.newRequest'))).toBeTruthy());
    expect(screen.queryByText(t('workbench.sidebar.menu.import'))).toBeNull();
    expect(screen.queryByText(t('workbench.sidebar.menu.newCollection'))).toBeNull();
    expect(screen.queryByText(t('shared.sampleCollection.menu'))).toBeNull();
  });

  it('gives an owner the "+" of specs and mocks, New Collection and the sample collection', async () => {
    mountSidebar('api-requests');
    act(theListArrives);
    await madeAnOwner();

    await waitFor(() => expect(screen.getByTestId('sidebar-create-spec')).toBeTruthy());
    expect(screen.getByTestId('sidebar-create-mock')).toBeTruthy();

    fireEvent.click(screen.getByTestId('sidebar-create-request'));
    await waitFor(() => expect(screen.getByText(t('workbench.sidebar.menu.newCollection'))).toBeTruthy());
    expect(screen.getByText(t('shared.sampleCollection.menu'))).toBeTruthy();
    expect(screen.getByText(t('workbench.sidebar.menu.import'))).toBeTruthy();
  });

  it("holds Export and neither Rename nor Delete in a request's menu for a read-only member", async () => {
    const container = mountSidebar('api-requests');
    act(theListArrives);
    await reached();

    const entries = await menuOf(container, 'request-reqlist1');

    expect(entries).toContain(EXPORT);
    expect(entries).not.toContain(RENAME);
    expect(entries).not.toContain(DELETE);
  });
});

describe('the Workflows view', () => {
  it('has no "+" for a read-only member, and the workflow keeps its row and Export', async () => {
    const container = mountSidebar('workflows');
    act(theListArrives);
    await reached();

    expect(screen.getByText('Sign in')).toBeTruthy();
    expect(plusCount(container)).toBe(0);
    const entries = await menuOf(container, 'workflow-wflsign1');
    expect(entries).toContain(EXPORT);
    expect(entries).not.toContain(RENAME);
    expect(entries).not.toContain(DELETE);

    await madeAnOwner();

    await waitFor(() => expect(plusCount(container)).toBeGreaterThan(0));
  });
});
