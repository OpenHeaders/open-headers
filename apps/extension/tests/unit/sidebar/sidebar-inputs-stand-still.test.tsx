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
 *   - a write draws again the rows it changed, and no row of another tree;
 *   - in a long tree a fold, a rename, a dirty flip and a pause each draw
 *     the rows they changed and no other, and no record is looked for
 *     by a search of the list;
 *   - a fold in a tree another view shows draws nothing;
 *   - a view builds the trees it shows and no other;
 *   - a saved example shows under its request;
 *   - in a sidebar of a known height the rows in the page are the ones
 *     its scroller shows, whatever the tree's length: a scroll step draws
 *     the rows that came into view and measures none, a write makes the
 *     faces of the rows in the page, a hover lights one line and looks
 *     for no row, and an opened tab's row is brought into view from its
 *     place in the list.
 *
 * jsdom lays nothing out: where a case hands the scrollers no height, a
 * list shows its first run of rows (`frame/section-window`).
 */

import type { InfoPopoverContent } from '@openheaders/ui/shared/info-popover';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { App as AntApp } from 'antd';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { shown, counts, counted, writes, manyRules } = vi.hoisted(() => {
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
  /** One collection of `count` rules, with a folder of two more rules ahead of them. */
  const manyRules = (count: number, collectionName = 'Suite') => {
    const collection = { uid: 'colmany1', name: collectionName, path: 'rules/suite-colmany1' };
    const folderPath = `${collection.path}/first-fldfirst`;
    const record = (uid: string, path: string) => ({
      schemaVersion: 5,
      uid,
      path,
      name: `Rule ${uid}`,
      type: 'header',
      enabled: true,
      published: true,
      conditions: [{ uid: `c${uid}`, type: 'request-domains', values: ['api.openheaders.io'] }],
      action: {
        requestHeaders: [{ uid: `h${uid}`, operation: 'override', headerName: 'X-Tenant', value: 'acme' }],
        responseHeaders: [],
      },
    });
    const inFolder = ['rulfold1', 'rulfold2'].map((uid) => record(uid, `${folderPath}/r-${uid}`));
    const atTop = Array.from({ length: count }, (_, at) => record(`rulm${at}`, `${collection.path}/r-rulm${at}`));
    const leaf = (rule: { uid: string; name: string; path: string }) => ({
      type: 'rule',
      uid: rule.uid,
      name: rule.name,
      path: rule.path,
      ruleType: 'header',
      enabled: true,
    });
    return {
      records: [...inFolder, ...atTop],
      trees: [
        {
          ...collection,
          tree: [
            { type: 'folder', uid: 'fldfirst', name: 'First', path: folderPath, children: inFolder.map(leaf) },
            ...atTop.map(leaf),
          ],
        },
      ],
    };
  };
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
    manyRules,
    shown: {
      ruleTrees,
      rules: {
        rules: [] as object[],
        localCollections: [ruleCollection],
        localCollectionTrees: ruleTrees() as object[],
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
      runningMocks: [],
      mockAddresses: new Map<string, string>(),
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
  useOwnRunningMocks: () => shown.runningMocks,
  useMockAddresses: () => shown.mockAddresses,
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
vi.mock('@openheaders/ui/workbench/components/sidebar/trees/rules/use-rules-tree', async (importActual) => {
  const actual =
    await importActual<typeof import('@openheaders/ui/workbench/components/sidebar/trees/rules/use-rules-tree')>();
  return { ...actual, useRulesTree: counted('rules', actual.useRulesTree) };
});
vi.mock('@openheaders/ui/workbench/components/sidebar/trees/templates/use-template-trees', async (importActual) => {
  const actual =
    await importActual<
      typeof import('@openheaders/ui/workbench/components/sidebar/trees/templates/use-template-trees')
    >();
  return { ...actual, useTemplateTrees: counted('templates', actual.useTemplateTrees) };
});
vi.mock('@openheaders/ui/workbench/components/sidebar/trees/requests/use-request-tree', async (importActual) => {
  const actual =
    await importActual<typeof import('@openheaders/ui/workbench/components/sidebar/trees/requests/use-request-tree')>();
  return { ...actual, useRequestTree: counted('requests', actual.useRequestTree) };
});
vi.mock(
  '@openheaders/ui/workbench/components/sidebar/trees/environments/use-environment-tree',
  async (importActual) => {
    const actual =
      await importActual<
        typeof import('@openheaders/ui/workbench/components/sidebar/trees/environments/use-environment-tree')
      >();
    return { ...actual, useEnvironmentTree: counted('environments', actual.useEnvironmentTree) };
  },
);
vi.mock('@openheaders/ui/workbench/components/sidebar/trees/specs/use-spec-tree', async (importActual) => {
  const actual =
    await importActual<typeof import('@openheaders/ui/workbench/components/sidebar/trees/specs/use-spec-tree')>();
  return { ...actual, useSpecTree: counted('specs', actual.useSpecTree) };
});
vi.mock('@openheaders/ui/workbench/components/sidebar/trees/rules-file/use-rules-file-tree', async (importActual) => {
  const actual =
    await importActual<
      typeof import('@openheaders/ui/workbench/components/sidebar/trees/rules-file/use-rules-file-tree')
    >();
  return { ...actual, useRulesFileTree: counted('rules file', actual.useRulesFileTree) };
});
vi.mock('@openheaders/ui/workbench/components/sidebar/trees/mocks/use-mock-tree', async (importActual) => {
  const actual =
    await importActual<typeof import('@openheaders/ui/workbench/components/sidebar/trees/mocks/use-mock-tree')>();
  return { ...actual, useMockTree: counted('mocks', actual.useMockTree) };
});
vi.mock('@openheaders/ui/workbench/components/sidebar/trees/workflows/use-workflow-tree', async (importActual) => {
  const actual =
    await importActual<
      typeof import('@openheaders/ui/workbench/components/sidebar/trees/workflows/use-workflow-tree')
    >();
  return { ...actual, useWorkflowTree: counted('workflows', actual.useWorkflowTree) };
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
  dirtyRuleUids: ReadonlySet<string>;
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
        dirtyRuleUids={data.dirtyRuleUids}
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

function mountSidebar(view: SidebarView, first: Partial<Data> = {}) {
  let data: Data = { activeTabId: null, expandedKeys: EVERY_CONTAINER, dirtyRuleUids: NO_DIRTY, ...first };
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
  shown.rules.rules = [];
  shown.rules.pausedUids = new Set();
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

  it("draws a renamed rule's row again at a write to the rules, and no template's and no environment's", () => {
    mountSidebar('http-rules');

    written(() => {
      const trees = shown.ruleTrees();
      trees[0].tree[0].children[0].name = 'Bearer token, renewed';
      shown.rules.localCollectionTrees = trees;
    });

    expect(drawnRows()).toEqual(['rule-rultoken']);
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

// ── A long tree: what one change costs, whatever the tree's length ──

const MANY_OPEN = new Set(['col-colmany1', 'folder-fldfirst']);
const FOLDED_RULES = ['rule-rulfold1', 'rule-rulfold2'];

/** The ids of the rows in the page. */
const rowsInPage = (container: HTMLElement): Set<string> =>
  new Set([...container.querySelectorAll('[data-item-id]')].map((row) => row.getAttribute('data-item-id') ?? ''));

/** How often a record was looked for by a search of the whole list, from here on. */
function watchRecordSearches(): { count: () => number; stop: () => void } {
  const find = Array.prototype.find;
  let searches = 0;
  const spy = vi.spyOn(Array.prototype, 'find').mockImplementation(function (this: unknown[], ...args) {
    if (this === shown.rules.rules) searches += 1;
    return find.apply(this, args);
  });
  return { count: () => searches, stop: () => spy.mockRestore() };
}

describe.each([100, 1_000])('a rules tree of %i rules', (length) => {
  const kinds = (): { rules: number; containers: number } => {
    const rows = drawnRows();
    return {
      rules: rows.filter((id) => id.startsWith('rule-')).length,
      containers: rows.filter((id) => id.startsWith('col-') || id.startsWith('folder-')).length,
    };
  };

  beforeEach(() => {
    const many = manyRules(length);
    shown.rules.rules = many.records;
    shown.rules.localCollectionTrees = many.trees;
  });

  it('looks for no record by a search of the list, at its first build and at a tree made again', () => {
    const searches = watchRecordSearches();
    try {
      mountSidebar('http-rules', { expandedKeys: MANY_OPEN });
      written(() => {
        shown.rules.localCollectionTrees = manyRules(length).trees;
      });

      expect(searches.count()).toBe(0);
    } finally {
      searches.stop();
    }
  });

  it('draws nothing again at a tree made again with what it held', () => {
    mountSidebar('http-rules', { expandedKeys: MANY_OPEN });

    written(() => {
      shown.rules.localCollectionTrees = manyRules(length).trees;
    });

    expect(drawnRows()).toEqual([]);
  });

  it('draws the folded row again at a fold, and no other row that was in the page', () => {
    const mounted = mountSidebar('http-rules', { expandedKeys: MANY_OPEN });
    const inPage = rowsInPage(mounted.container);

    mounted.again({ expandedKeys: new Set(['col-colmany1']) });

    expect(drawnRows().filter((id) => inPage.has(id))).toEqual(['folder-fldfirst']);
  });

  it("draws a renamed collection's row again, and no other", () => {
    mountSidebar('http-rules', { expandedKeys: MANY_OPEN });

    written(() => {
      shown.rules.localCollectionTrees = manyRules(length, 'Suite, renamed').trees;
    });

    expect(drawnRows()).toEqual(['col-colmany1']);
  });

  it("draws a rule's row again when it turns dirty, and no other", () => {
    const mounted = mountSidebar('http-rules', { expandedKeys: MANY_OPEN });

    mounted.again({ dirtyRuleUids: new Set(['rulm7']) });

    expect(drawnRows()).toEqual(['rule-rulm7']);
  });

  it('draws a paused folder and its rules again, and no other', () => {
    mountSidebar('http-rules', { expandedKeys: MANY_OPEN });

    written(() => {
      shown.rules.pausedUids = new Set(['fldfirst', 'rulfold1', 'rulfold2']);
    });

    expect(drawnRows()).toEqual(['folder-fldfirst', ...FOLDED_RULES].sort());
  });

  it("draws again the rows of the rules in the page when their records arrive as new objects, and no container's", () => {
    const mounted = mountSidebar('http-rules', { expandedKeys: MANY_OPEN });
    const rulesInPage = [...rowsInPage(mounted.container)].filter((id) => id.startsWith('rule-')).length;
    expect(rulesInPage).toBeGreaterThan(0);

    written(() => {
      shown.rules.rules = manyRules(length).records;
    });

    expect(kinds()).toEqual({ rules: rulesInPage, containers: 0 });
  });
});

// ── A long tree in a sidebar of a known height: what is in the page at all ──

/** A section's scroller is this tall; nothing else in the page has a height. */
const VIEWPORT_PX = 400;
const ROW_PX = 22;
/** The rows a 400 px scroller mounts: what it shows and 600 px beyond each edge, and one for a row cut at an edge. */
const WINDOW_ROWS = Math.ceil((VIEWPORT_PX + 2 * 600) / ROW_PX) + 1;

describe.each([100, 1_000, 10_000])('a rules tree of %i rules in a sidebar 400 px tall', (length) => {
  const ruleRows = (container: HTMLElement): string[] =>
    [...container.querySelectorAll('[data-item-id^="rule-"]')].map((row) => row.getAttribute('data-item-id') ?? '');
  const rulesScroller = (container: HTMLElement): HTMLElement => {
    const scroller = container
      .querySelector('[data-item-id="col-colmany1"]')
      ?.closest<HTMLElement>('.oh-scroll-topline');
    if (!scroller) throw new Error('no scroller');
    return scroller;
  };

  beforeEach(() => {
    const many = manyRules(length);
    shown.rules.rules = many.records;
    shown.rules.localCollectionTrees = many.trees;
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(function (this: HTMLElement) {
      return this.style.overflowY === 'auto' ? VIEWPORT_PX : 0;
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('holds in the page the rows its scroller shows, whatever the tree’s length', () => {
    const mounted = mountSidebar('http-rules', { expandedKeys: MANY_OPEN });

    expect(ruleRows(mounted.container).length).toBeLessThanOrEqual(WINDOW_ROWS);
    expect(ruleRows(mounted.container)).toContain('rule-rulfold1');
  });

  it('draws at a scroll step the rows that came into view, and measures none', () => {
    const mounted = mountSidebar('http-rules', { expandedKeys: MANY_OPEN });
    const before = new Set(ruleRows(mounted.container));
    const scroller = rulesScroller(mounted.container);
    const rects = vi.spyOn(Element.prototype, 'getBoundingClientRect');
    counts.drawn.length = 0;

    scroller.scrollTop = 30 * ROW_PX;
    fireEvent.scroll(scroller);

    expect(drawnRows().filter((id) => before.has(id))).toEqual([]);
    expect(ruleRows(mounted.container).length).toBeLessThanOrEqual(WINDOW_ROWS);
    expect(rects).not.toHaveBeenCalled();
  });

  it('makes at a write no more faces than the rows it holds in the page', () => {
    mountSidebar('http-rules', { expandedKeys: MANY_OPEN });

    written(() => {
      shown.rules.rules = manyRules(length).records;
    });

    expect(kindsOf(drawnRows()).rules).toBeLessThanOrEqual(WINDOW_ROWS);
  });

  it('lights the parent guide of a hovered row as one line, with no search of the page', () => {
    const mounted = mountSidebar('http-rules', { expandedKeys: MANY_OPEN });
    const hovered = mounted.container.querySelector('[data-item-id="rule-rulm3"]');
    if (hovered === null) throw new Error('no row to hover');
    const one = vi.spyOn(Element.prototype, 'querySelector');
    const all = vi.spyOn(Element.prototype, 'querySelectorAll');

    fireEvent.mouseOver(hovered);

    const searches = one.mock.calls.length + all.mock.calls.length;
    one.mockRestore();
    all.mockRestore();
    const lit = [...mounted.container.querySelectorAll<HTMLElement>('.rules-sidebar-item-guide--parent')].filter(
      (line) => !line.hidden,
    );
    expect(searches).toBe(0);
    // The collection's guide: from its first child's row down its whole run — the folder, its two rules, every rule.
    expect(lit.map((line) => [line.style.top, line.style.height])).toEqual([
      [`${ROW_PX}px`, `${(length + 3) * ROW_PX}px`],
    ]);
  });

  it('brings an opened tab’s row into view from its place in the list, and puts it in the page', () => {
    const mounted = mountSidebar('http-rules', { expandedKeys: MANY_OPEN });
    const last = `rule-rulm${length - 1}`;
    const scroller = rulesScroller(mounted.container);
    const lastInPage = (): boolean => ruleRows(mounted.container).includes(last);
    const wasInPage = lastInPage();

    mounted.again({ activeTabId: `edit-rulm${length - 1}` });

    // The collection, its folder and the folder's two rules stand above the rules: the last rule is the list's last place.
    const lastPlace = length + 3;
    expect(scroller.scrollTop).toBe((lastPlace + 1) * ROW_PX - VIEWPORT_PX);
    expect(lastInPage()).toBe(true);
    expect(wasInPage).toBe(false);
    expect(ruleRows(mounted.container).length).toBeLessThanOrEqual(WINDOW_ROWS);
  });
});

function kindsOf(rows: readonly string[]): { rules: number; containers: number } {
  return {
    rules: rows.filter((id) => id.startsWith('rule-')).length,
    containers: rows.filter((id) => id.startsWith('col-') || id.startsWith('folder-')).length,
  };
}
