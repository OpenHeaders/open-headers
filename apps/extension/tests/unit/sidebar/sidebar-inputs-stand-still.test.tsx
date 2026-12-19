// @vitest-environment jsdom
/**
 * The real sidebar, counted: which rows are drawn again, and which trees
 * a view builds at all.
 *
 * The workspace's data is handed in through the reader hooks as the same
 * objects at every read; every function — the readers' writers and the
 * mount's own — is another one at every render, as a shell that renders
 * makes them. A write reaches a reader as a real one does: the reader is
 * told, and whoever reads it draws again by itself.
 *
 * Pins:
 *   - a render of the mount that changes no data draws no row again;
 *   - a tab switch draws again the rows it selects and leaves, no other;
 *   - a write to one tree draws that tree's rows again, no other's;
 *   - a fold in a tree another view shows draws nothing;
 *   - a view builds the trees it shows and no other;
 *   - a saved example shows under its request.
 */

import type { InfoPopoverContent } from '@openheaders/ui/shared/info-popover';
import { act, cleanup, render } from '@testing-library/react';
import { App as AntApp } from 'antd';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { shown, counts, counted, writes } = vi.hoisted(() => {
  const ruleCollection = { uid: 'col00001', name: 'Staging overrides', path: 'rules/staging-col00001' };
  const templateCollection = { uid: 'tcl00001', name: 'Team templates', path: 'templates/team-tcl00001' };
  const requestCollection = { uid: 'rcl00001', name: 'Billing API', path: 'requests/billing-rcl00001' };
  const ruleTrees = () => [
    {
      ...ruleCollection,
      tree: [
        {
          type: 'folder',
          uid: 'fldchaos',
          name: 'Chaos',
          path: `${ruleCollection.path}/chaos-fldchaos`,
          children: [
            {
              type: 'rule',
              uid: 'rultoken',
              name: 'Bearer token',
              path: `${ruleCollection.path}/chaos-fldchaos/bearer-rultoken`,
              ruleType: 'header',
              enabled: true,
            },
          ],
        },
      ],
    },
  ];
  const counts = {
    /** The id of each row drawn, once a drawing. */
    drawn: [] as string[],
    /** The name of each tree builder called, once a call. */
    built: [] as string[],
  };
  /** What tells the readers the workspace's data moved. */
  const told = new Set<() => void>();
  const writes = {
    count: 0,
    read: () => writes.count,
    subscribe: (tell: () => void) => {
      told.add(tell);
      return () => {
        told.delete(tell);
      };
    },
    land: () => {
      writes.count += 1;
      for (const tell of told) tell();
    },
  };
  return {
    counts,
    writes,
    counted:
      <Args extends unknown[], Result>(name: string, build: (...args: Args) => Result) =>
      (...args: Args): Result => {
        counts.built.push(name);
        return build(...args);
      },
    shown: {
      ruleTrees,
      rules: {
        rules: [],
        localCollections: [ruleCollection],
        localCollectionTrees: ruleTrees(),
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
              {
                type: 'websocket-request',
                uid: 'wsrfeed1',
                name: 'Invoice feed',
                path: `${requestCollection.path}/feed-wsrfeed1`,
                flavor: 'raw',
              },
            ],
          },
        ],
      },
      environments: [{ schemaVersion: 5, uid: 'envstage', name: 'Staging', variables: [] }],
      liveVariables: [],
      workflows: [],
      liveCaches: {},
      mocks: [],
      specs: [],
      noSpecDrift: new Set<string>(),
      runningMocks: { mocks: [], refused: null },
      rulesFile: { known: true, text: null },
      httpExamples: new Map(),
      grpcExamples: new Map(),
      wsExamples: new Map<string, unknown[]>(),
      mqttExamples: new Map(),
      resolver: { resolve: () => undefined, resolveScopedWithDiagnostics: () => undefined },
    },
  };
});

// ── The workspace's data: the same objects at every read, a new writer at every read ──

const writer = () => vi.fn(async () => null);

vi.mock('@openheaders/ui/shared/hooks/readers/useRules', async () => {
  const { useSyncExternalStore } = await import('react');
  return {
    useRules: () => {
      useSyncExternalStore(writes.subscribe, writes.read);
      return rulesAsRead();
    },
  };
});
const rulesAsRead = () => ({
  ...shown.rules,
  activeWorkspaceId: 'wsshown1',
  togglePause: vi.fn(),
  clearPauseOverride: vi.fn(),
  clearNestedPauseOverrides: vi.fn(),
  updateLocalRule: writer(),
  deleteLocalCollection: writer(),
  createLocalFolder: writer(),
  renameLocalFolder: writer(),
  deleteLocalFolder: writer(),
  renameLocalCollection: writer(),
  createLocalCollection: writer(),
  deleteTemplate: writer(),
  updateTemplate: writer(),
  createTemplateCollection: writer(),
  renameTemplateCollection: writer(),
  deleteTemplateCollection: writer(),
  createTemplateFolder: writer(),
  renameTemplateFolder: writer(),
  deleteTemplateFolder: writer(),
});
vi.mock('@openheaders/ui/shared/hooks/readers/useRequests', () => ({
  useRequests: () => ({
    ...shown.requests,
    updateRequest: writer(),
    deleteRequest: writer(),
    updateGrpcRequest: writer(),
    deleteGrpcRequest: writer(),
    updateWebSocketRequest: writer(),
    deleteWebSocketRequest: writer(),
    updateMqttRequest: writer(),
    deleteMqttRequest: writer(),
    updateGraphqlRequest: writer(),
    deleteGraphqlRequest: writer(),
    createCollection: writer(),
    renameCollection: writer(),
    deleteCollection: writer(),
    createFolder: writer(),
    renameFolder: writer(),
    deleteFolder: writer(),
  }),
}));
vi.mock('@openheaders/ui/shared/hooks/readers/useEnvironments', () => ({
  useEnvironments: () => ({
    environments: shown.environments,
    activeEnvironmentId: null,
    defaultEnvironmentId: null,
    createEnvironment: writer(),
    renameEnvironment: writer(),
    deleteEnvironment: writer(),
    setDefaultEnvironment: writer(),
  }),
}));
vi.mock('@openheaders/ui/shared/hooks/readers/useLiveVariables', () => ({
  useLiveVariables: () => ({ variables: shown.liveVariables }),
}));
vi.mock('@openheaders/ui/shared/hooks/readers/useLiveWorkflows', () => ({
  useLiveWorkflows: () => ({
    workflows: shown.workflows,
    refreshNow: writer(),
    updateWorkflow: writer(),
    deleteWorkflow: writer(),
  }),
}));
vi.mock('@openheaders/ui/shared/hooks/readers/useLiveCache', () => ({
  useAllLiveCaches: () => ({ byWorkflowUid: shown.liveCaches }),
}));
vi.mock('@openheaders/ui/shared/hooks/readers/useResponseExamples', () => ({
  useResponseExamplesByRequest: () => shown.httpExamples,
}));
vi.mock('@openheaders/ui/shared/hooks/readers/useGrpcResponseExamples', () => ({
  useGrpcResponseExamplesByRequest: () => shown.grpcExamples,
}));
vi.mock('@openheaders/ui/shared/hooks/readers/useWsResponseExamples', async () => {
  const { useSyncExternalStore } = await import('react');
  return {
    useWsResponseExamplesByRequest: () => {
      useSyncExternalStore(writes.subscribe, writes.read);
      return shown.wsExamples;
    },
  };
});
vi.mock('@openheaders/ui/shared/hooks/readers/useMqttResponseExamples', () => ({
  useMqttResponseExamplesByRequest: () => shown.mqttExamples,
}));
vi.mock('@openheaders/ui/shared/hooks/readers/useMocks', () => ({ useMocks: () => shown.mocks }));
vi.mock('@openheaders/ui/shared/hooks/readers/useSpecs', () => ({ useSpecs: () => shown.specs }));
vi.mock('@openheaders/ui/shared/hooks/readers/useSpecRulesFile', () => ({ useSpecRulesFile: () => shown.rulesFile }));
vi.mock('@openheaders/ui/workbench/components/specs/use-spec-drift', () => ({
  useDriftedSpecUids: () => shown.noSpecDrift,
}));
vi.mock('@openheaders/ui/workbench/components/mock/use-running-mocks', () => ({
  useRunningMocks: () => shown.runningMocks,
}));
vi.mock('@openheaders/ui/shared/hooks/variables/useVariableResolver', () => ({
  useVariableResolver: () => shown.resolver,
}));
vi.mock('@openheaders/ui/shared/permissions/useHeldActs', async () => {
  const { A_PERSON_WHO_HOLDS_EVERYTHING } = await import('../../helpers/held-acts');
  return { useHeldActs: () => A_PERSON_WHO_HOLDS_EVERYTHING };
});
vi.mock('@openheaders/ui/workbench/services/env-switcher', () => ({
  useEnvSwitcher: () => ({ pickActiveEnvironment: vi.fn() }),
}));
vi.mock('@openheaders/ui/workbench/settings/hooks', () => ({ useSettingValue: () => false }));
vi.mock('@openheaders/ui/shared/hooks/mutators/useRuleMutator', () => ({
  useRuleMutator: () => ({ toggleRule: vi.fn(async () => ({ ok: true })) }),
}));
vi.mock('@openheaders/ui/shared/hooks/mutators/useSpecRulesMutator', () => ({
  useSpecRulesMutator: () => ({ remove: vi.fn(async () => ({ ok: true })) }),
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

// ── The two counters: each row drawn, each tree builder called ──────

vi.mock('@openheaders/ui/workbench/components/sidebar/TreeNodeRow', async (importActual) => {
  const actual = await importActual<typeof import('@openheaders/ui/workbench/components/sidebar/TreeNodeRow')>();
  const Row = actual.TreeNodeRow;
  return {
    ...actual,
    TreeNodeRow: (props: Parameters<typeof Row>[0]) => {
      counts.drawn.push(props.node.id);
      return <Row {...props} />;
    },
  };
});
vi.mock('@openheaders/ui/workbench/components/sidebar/useRulesTreeNodes', async (importActual) => {
  const actual = await importActual<typeof import('@openheaders/ui/workbench/components/sidebar/useRulesTreeNodes')>();
  return { ...actual, useRulesTreeNodes: counted('rules', actual.useRulesTreeNodes) };
});
vi.mock('@openheaders/ui/workbench/components/sidebar/useTemplateTreeNodes', async (importActual) => {
  const actual =
    await importActual<typeof import('@openheaders/ui/workbench/components/sidebar/useTemplateTreeNodes')>();
  return { ...actual, useTemplateTreeNodes: counted('templates', actual.useTemplateTreeNodes) };
});
vi.mock('@openheaders/ui/workbench/components/sidebar/useRequestTreeNodes', async (importActual) => {
  const actual =
    await importActual<typeof import('@openheaders/ui/workbench/components/sidebar/useRequestTreeNodes')>();
  return { ...actual, useRequestTreeNodes: counted('requests', actual.useRequestTreeNodes) };
});
vi.mock('@openheaders/ui/workbench/components/sidebar/useEnvironmentNodes', async (importActual) => {
  const actual =
    await importActual<typeof import('@openheaders/ui/workbench/components/sidebar/useEnvironmentNodes')>();
  return { ...actual, useEnvironmentNodes: counted('environments', actual.useEnvironmentNodes) };
});
vi.mock('@openheaders/ui/workbench/components/sidebar/useSpecNodes', async (importActual) => {
  const actual = await importActual<typeof import('@openheaders/ui/workbench/components/sidebar/useSpecNodes')>();
  return { ...actual, useSpecNodes: counted('specs', actual.useSpecNodes) };
});
vi.mock('@openheaders/ui/workbench/components/sidebar/useRulesFileNode', async (importActual) => {
  const actual = await importActual<typeof import('@openheaders/ui/workbench/components/sidebar/useRulesFileNode')>();
  return { ...actual, useRulesFileNode: counted('rules file', actual.useRulesFileNode) };
});
vi.mock('@openheaders/ui/workbench/components/sidebar/useMockNodes', async (importActual) => {
  const actual = await importActual<typeof import('@openheaders/ui/workbench/components/sidebar/useMockNodes')>();
  return { ...actual, useMockNodes: counted('mocks', actual.useMockNodes) };
});
vi.mock('@openheaders/ui/workbench/components/sidebar/useWorkflowNodes', async (importActual) => {
  const actual = await importActual<typeof import('@openheaders/ui/workbench/components/sidebar/useWorkflowNodes')>();
  return { ...actual, useWorkflowNodes: counted('workflows', actual.useWorkflowNodes) };
});
vi.mock('@openheaders/ui/workbench/components/sidebar/useVariableSingletonNodes', async (importActual) => {
  const actual =
    await importActual<typeof import('@openheaders/ui/workbench/components/sidebar/useVariableSingletonNodes')>();
  return { ...actual, useVariableSingletonNodes: counted('openers', actual.useVariableSingletonNodes) };
});

import Sidebar, { type SidebarView } from '@openheaders/ui/workbench/components/sidebar/Sidebar';

class ResizeObserverStub implements ResizeObserver {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

const INFO: InfoPopoverContent = { title: 'Sidebar', summary: 'The tree of the shown workspace.' };
const EVERY_SECTION: Record<string, boolean> = {
  rules: true,
  templates: true,
  environments: true,
  'api-requests': true,
  specs: true,
  mocks: true,
  workflows: true,
};
const EVERY_CONTAINER = new Set([
  'col-col00001',
  'folder-fldchaos',
  'tpl-col-tcl00001',
  'req-col-rcl00001',
  'websocket-request-wsrfeed1',
]);
const NO_DIRTY: ReadonlySet<string> = new Set();

const RULES_ROWS = ['col-col00001', 'folder-fldchaos', 'rule-rultoken'];

interface Data {
  activeTabId: string | null;
  expandedKeys: Set<string>;
}

/** The sidebar as its mount renders it: the data named, and every function made at this render. */
function sidebar(view: SidebarView, data: Data) {
  return (
    <AntApp>
      <Sidebar
        view={view}
        info={INFO}
        activeTabId={data.activeTabId}
        onSelectRule={vi.fn()}
        onCreateRule={vi.fn()}
        onDeleteRule={vi.fn()}
        onExportEntity={vi.fn()}
        onExportSelection={vi.fn()}
        onOpenCollectionOverview={vi.fn()}
        onOpenFolderOverview={vi.fn()}
        onSelectTemplate={vi.fn()}
        onSelectEnvironment={vi.fn()}
        onOpenVault={vi.fn()}
        onOpenWorkspaceVariables={vi.fn()}
        onOpenLiveVariables={vi.fn()}
        onCreateWorkflow={vi.fn()}
        onSelectRequest={vi.fn()}
        onCreateRequest={vi.fn()}
        onCreateRequestOfKind={vi.fn()}
        onSelectWebSocketRequest={vi.fn()}
        onSelectWsResponseExample={vi.fn()}
        onAddSampleCollection={vi.fn(async () => undefined)}
        onImport={vi.fn()}
        searchRef={() => {}}
        dirtyRuleUids={NO_DIRTY}
        dirtyRequestUids={NO_DIRTY}
        dirtyWorkflowUids={NO_DIRTY}
        unresolvableWorkflowUids={NO_DIRTY}
        onHide={vi.fn()}
        expandedKeys={data.expandedKeys}
        setExpandedKeys={vi.fn()}
        sectionsExpanded={EVERY_SECTION}
        setSectionsExpanded={vi.fn()}
      />
    </AntApp>
  );
}

function mountSidebar(view: SidebarView) {
  let data: Data = { activeTabId: null, expandedKeys: EVERY_CONTAINER };
  const { container, rerender } = render(sidebar(view, data));
  return {
    container,
    /** The mount renders again: `change` is the data that moved, nothing where none did. */
    again(change: Partial<Data> = {}): void {
      data = { ...data, ...change };
      counts.drawn.length = 0;
      rerender(sidebar(view, data));
    },
  };
}

/** A write lands in the workspace: `change` moves the data, and the readers are told. */
function written(change: () => void): void {
  counts.drawn.length = 0;
  act(() => {
    change();
    writes.land();
  });
}

/** The rows drawn since the mount last rendered or a write last landed, each once. */
const drawnRows = (): string[] => [...new Set(counts.drawn)].sort();

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', ResizeObserverStub);
  counts.drawn.length = 0;
  counts.built.length = 0;
});

afterEach(() => {
  cleanup();
  shown.rules.localCollectionTrees = shown.ruleTrees();
  shown.wsExamples = new Map();
});

describe('the HTTP Rules view', () => {
  it('draws no row again when its mount renders with no data changed', () => {
    const mounted = mountSidebar('http-rules');
    expect(drawnRows()).toEqual(
      [...RULES_ROWS, 'sys-tpl-col', 'tpl-col-tcl00001', 'tpl-tplauth1', 'env-envstage'].sort(),
    );

    mounted.again();

    expect(drawnRows()).toEqual([]);
  });

  it('draws again the row a tab switch selects and the row it leaves, and no other', () => {
    const mounted = mountSidebar('http-rules');

    mounted.again({ activeTabId: 'edit-rultoken' });
    expect(drawnRows()).toEqual(['rule-rultoken']);

    mounted.again({ activeTabId: 'tpl-edit-tplauth1' });
    expect(drawnRows()).toEqual(['rule-rultoken', 'tpl-tplauth1']);
  });

  it("draws the rules' rows again at a write to the rules, and no template's and no environment's", () => {
    mountSidebar('http-rules');

    written(() => {
      shown.rules.localCollectionTrees = shown.ruleTrees();
    });

    expect(drawnRows()).toEqual([...RULES_ROWS].sort());
  });

  it('draws nothing at a fold in a tree another view shows', () => {
    const mounted = mountSidebar('http-rules');

    mounted.again({ expandedKeys: new Set([...EVERY_CONTAINER].filter((key) => key !== 'req-col-rcl00001')) });

    expect(drawnRows()).toEqual([]);
  });

  it('builds the trees it shows and no other', () => {
    mountSidebar('http-rules');

    expect([...new Set(counts.built)].sort()).toEqual(['environments', 'rules', 'templates']);
  });
});

describe('the Variables view', () => {
  it('builds its opener rows and the environments, and no tree of another view', () => {
    mountSidebar('variables');

    expect([...new Set(counts.built)].sort()).toEqual(['environments', 'openers']);
  });
});

describe('the Workflows view', () => {
  it('builds the workflows and the environments, and no tree of another view', () => {
    mountSidebar('workflows');

    expect([...new Set(counts.built)].sort()).toEqual(['environments', 'workflows']);
  });
});

describe('the API Requests view', () => {
  it('builds the trees it shows and no other', () => {
    mountSidebar('api-requests');

    expect([...new Set(counts.built)].sort()).toEqual([
      'environments',
      'mocks',
      'openers',
      'requests',
      'rules file',
      'specs',
    ]);
  });

  it('draws no row again when its mount renders with no data changed', () => {
    const mounted = mountSidebar('api-requests');

    mounted.again();

    expect(drawnRows()).toEqual([]);
  });

  it('shows a saved WebSocket example under its request once it is saved', () => {
    const mounted = mountSidebar('api-requests');
    expect(mounted.container.querySelector('[data-item-id="ws-example-wsx00001"]')).toBeNull();

    written(() => {
      shown.wsExamples = new Map([
        ['wsrfeed1', [{ uid: 'wsx00001', name: 'First frames', websocketRequestUid: 'wsrfeed1' }]],
      ]);
    });

    expect(mounted.container.querySelector('[data-item-id="ws-example-wsx00001"]')).not.toBeNull();
  });
});
