// @vitest-environment jsdom
/**
 * What a sidebar tree is built from: its data, and nothing else.
 *
 * A builder is handed data and actions. Its list is the same object for
 * as long as the data is — whatever functions a render above happens to
 * make anew — and is built again when any one piece of its data changes.
 * A row pressed calls the function handed last. A folded section has no
 * rows.
 *
 * Pins both directions for every tree: no action rebuilds a list, and no
 * piece of data is left out of what does.
 */

import type { CollectionTree, LiveWorkflow, Mock, Spec } from '@openheaders/core/types';
import { VariableResolver } from '@openheaders/core/variables';
import { UiThemeProvider } from '@openheaders/ui/context/ui-theme';
import type { TreeNode } from '@openheaders/ui/workbench/components/sidebar/types';
import { useEnvironmentNodes } from '@openheaders/ui/workbench/components/sidebar/useEnvironmentNodes';
import { useMockNodes } from '@openheaders/ui/workbench/components/sidebar/useMockNodes';
import { useRequestTreeNodes } from '@openheaders/ui/workbench/components/sidebar/useRequestTreeNodes';
import { useRulesFileNode } from '@openheaders/ui/workbench/components/sidebar/useRulesFileNode';
import { useRulesTreeNodes } from '@openheaders/ui/workbench/components/sidebar/useRulesTreeNodes';
import { useSpecNodes } from '@openheaders/ui/workbench/components/sidebar/useSpecNodes';
import { useTemplateTreeNodes } from '@openheaders/ui/workbench/components/sidebar/useTemplateTreeNodes';
import { useVariableSingletonNodes } from '@openheaders/ui/workbench/components/sidebar/useVariableSingletonNodes';
import { useWorkflowNodes } from '@openheaders/ui/workbench/components/sidebar/useWorkflowNodes';
import { cleanup, renderHook } from '@testing-library/react';
import { App as AntApp } from 'antd';
import type React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EVERY_ROW_CONTROL } from '../../helpers/row-offers';
import { makeTree } from '../arrival-trust/_trees';

vi.mock('@openheaders/ui/workbench/hooks/useCopyRequestSnippet', () => ({ useCopyRequestSnippet: () => copySnippet }));
vi.mock('@openheaders/ui/workbench/hooks/useConvertRequestToGraphql', () => ({
  useConvertRequestToGraphql: () => convertToGraphql,
}));

const { copySnippet, convertToGraphql } = vi.hoisted(() => ({ copySnippet: vi.fn(), convertToGraphql: vi.fn() }));

afterEach(cleanup);

// ── The tone the dirty dot wears, as the host's theme hands it ──────

let dirtyTone = '#ff7875';
const Shell: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <UiThemeProvider
    value={{ isDarkMode: false, monacoTheme: 'vs', dirtyTone, unresolvedTone: '#f5222d', saveAccent: '#f5722d' }}
  >
    <AntApp>{children}</AntApp>
  </UiThemeProvider>
);

// ── The data ────────────────────────────────────────────────────────

const RULE_TREES: CollectionTree[] = [
  makeTree(
    'col00001',
    [
      {
        type: 'folder',
        uid: 'fld00001',
        name: 'Chaos',
        path: 'rules/staging-col00001/chaos-fld00001',
        children: [
          {
            type: 'rule',
            uid: 'rule0001',
            name: 'Bearer token',
            path: 'rules/staging-col00001/chaos-fld00001/bearer-rule0001',
            ruleType: 'header',
            enabled: true,
          },
        ],
      },
    ],
    { name: 'Staging overrides', path: 'rules/staging-col00001' },
  ),
];

const TEMPLATE_TREES: CollectionTree[] = [
  makeTree(
    'tcl00001',
    [
      {
        type: 'template',
        uid: 'tpl00001',
        name: 'Tenant header',
        path: 'templates/team-tcl00001/tenant-tpl00001',
        ruleType: 'header',
        icon: '',
      },
    ],
    { name: 'Team templates', path: 'templates/team-tcl00001' },
  ),
];

const REQUEST_TREES: CollectionTree[] = [
  makeTree(
    'rcl00001',
    [
      {
        type: 'request',
        uid: 'req00001',
        name: 'List invoices',
        path: 'requests/billing-rcl00001/list-req00001',
        method: 'GET',
      },
      {
        type: 'websocket-request',
        uid: 'wsr00001',
        name: 'Invoice feed',
        path: 'requests/billing-rcl00001/feed-wsr00001',
        flavor: 'raw',
      },
      { type: 'mqtt-request', uid: 'mqr00001', name: 'Meter', path: 'requests/billing-rcl00001/meter-mqr00001' },
    ],
    { name: 'Billing API', path: 'requests/billing-rcl00001' },
  ),
];

const SPEC: Spec = {
  schemaVersion: 5,
  uid: 'spec0001',
  path: 'specs/billing-spec0001',
  name: 'Billing spec',
  format: 'openapi-3.1',
  rootFileUid: 'file0001',
  files: [{ uid: 'file0001', fileName: 'openapi.yaml', content: 'openapi: 3.1.0\n' }],
};

const MOCK: Mock = {
  schemaVersion: 5,
  uid: 'mock0001',
  path: 'mocks/notes-mock0001',
  name: 'Notes',
  key: 'notes',
  port: 8141,
  allowedOrigins: [],
  routes: [],
};

const WORKFLOW: LiveWorkflow = {
  schemaVersion: 5,
  uid: 'wfl00001',
  path: 'live-workflows/sign-in-wfl00001',
  name: 'Sign in',
  enabled: true,
  published: true,
  steps: [{ uid: 'stp00001', id: 'step1', requestUid: 'req00001', captures: [] }],
  refresh: { kind: 'manual' },
};

const everyRowOpen = (): boolean => true;

// ── How a builder is handed its inputs ──────────────────────────────

type RulesData = Parameters<typeof useRulesTreeNodes>[0];
type RulesActions = Parameters<typeof useRulesTreeNodes>[1];
type TemplatesData = Parameters<typeof useTemplateTreeNodes>[0];
type TemplatesActions = Parameters<typeof useTemplateTreeNodes>[1];
type RequestsData = Parameters<typeof useRequestTreeNodes>[0];
type RequestsActions = Parameters<typeof useRequestTreeNodes>[1];
type EnvironmentsData = Parameters<typeof useEnvironmentNodes>[0];
type EnvironmentsActions = Parameters<typeof useEnvironmentNodes>[1];
type SpecsData = Parameters<typeof useSpecNodes>[0];
type SpecsActions = Parameters<typeof useSpecNodes>[1];
type RulesFileData = Parameters<typeof useRulesFileNode>[0];
type RulesFileActions = Parameters<typeof useRulesFileNode>[1];
type MocksData = Parameters<typeof useMockNodes>[0];
type MocksActions = Parameters<typeof useMockNodes>[1];
type WorkflowsData = Parameters<typeof useWorkflowNodes>[0];
type WorkflowsActions = Parameters<typeof useWorkflowNodes>[1];
type OpenerActions = Parameters<typeof useVariableSingletonNodes>[0];

const RULES_DATA: RulesData = {
  offers: EVERY_ROW_CONTROL.rules,
  sectionOpen: true,
  rules: [],
  localCollectionTrees: RULE_TREES,
  pauseMarkers: new Map(),
  pausedUids: new Set(),
  unresolvableRuleUids: new Set(),
  dirtyRuleUids: new Set(['rule0001']),
  isExpandedKey: everyRowOpen,
  filterText: '',
};
const rulesActions = (): RulesActions => ({
  setExpandedKeys: vi.fn(),
  toggleExpand: vi.fn(),
  setRenamingId: vi.fn(),
  confirmDelete: vi.fn(),
  handleToggleRule: vi.fn(),
  togglePause: vi.fn(),
  clearPauseOverride: vi.fn(),
  clearNestedPauseOverrides: vi.fn(),
  updateLocalRule: vi.fn(),
  createLocalFolder: vi.fn(async () => null),
  renameLocalFolder: vi.fn(),
  deleteLocalFolder: vi.fn(),
  renameLocalCollection: vi.fn(),
  deleteLocalCollection: vi.fn(),
  onCreateRule: vi.fn(),
  onSelectRule: vi.fn(),
  onDeleteRule: vi.fn(),
  onExportEntity: vi.fn(),
  onOpenCollectionOverview: vi.fn(),
  onOpenFolderOverview: vi.fn(),
  onOpenCollectionVariables: vi.fn(),
});

const TEMPLATES_DATA: TemplatesData = {
  offers: EVERY_ROW_CONTROL.templates,
  sectionOpen: true,
  templateCollectionTrees: TEMPLATE_TREES,
  isExpandedKey: everyRowOpen,
  filterText: '',
};
const templatesActions = (): TemplatesActions => ({
  setExpandedKeys: vi.fn(),
  toggleExpand: vi.fn(),
  setRenamingId: vi.fn(),
  confirmDelete: vi.fn(),
  createTemplateFolder: vi.fn(async () => null),
  renameTemplateFolder: vi.fn(),
  deleteTemplateFolder: vi.fn(),
  renameTemplateCollection: vi.fn(),
  deleteTemplateCollection: vi.fn(),
  updateTemplate: vi.fn(),
  deleteTemplate: vi.fn(),
  onCreateRule: vi.fn(),
  onSelectTemplate: vi.fn(),
  onOpenTemplateCollectionOverview: vi.fn(),
  onOpenTemplateFolderOverview: vi.fn(),
  onExportEntity: vi.fn(),
  onOpenCollectionVariables: vi.fn(),
});

const REQUESTS_DATA: RequestsData = {
  offers: EVERY_ROW_CONTROL.requests,
  sectionOpen: true,
  requestCollectionTrees: REQUEST_TREES,
  requestCollections: REQUEST_TREES,
  allRequests: [],
  allGrpcRequests: [],
  allWebSocketRequests: [],
  allMqttRequests: [],
  allGraphqlRequests: [],
  resolver: new VariableResolver(),
  dirtyRequestUids: new Set(['req00001']),
  responseExamplesByRequest: new Map(),
  grpcResponseExamplesByRequest: new Map(),
  wsResponseExamplesByRequest: new Map(),
  mqttResponseExamplesByRequest: new Map(),
  isExpandedKey: everyRowOpen,
  filterText: '',
};
const requestsActions = (): RequestsActions => ({
  renameResponseExample: vi.fn(),
  duplicateResponseExample: vi.fn(),
  deleteResponseExample: vi.fn(),
  renameGrpcResponseExample: vi.fn(),
  duplicateGrpcResponseExample: vi.fn(),
  deleteGrpcResponseExample: vi.fn(),
  renameWsResponseExample: vi.fn(),
  duplicateWsResponseExample: vi.fn(),
  deleteWsResponseExample: vi.fn(),
  renameMqttResponseExample: vi.fn(),
  duplicateMqttResponseExample: vi.fn(),
  deleteMqttResponseExample: vi.fn(),
  setExpandedKeys: vi.fn(),
  toggleExpand: vi.fn(),
  setRenamingId: vi.fn(),
  confirmDelete: vi.fn(),
  updateRequestData: vi.fn(),
  deleteRequest: vi.fn(),
  updateGrpcRequestData: vi.fn(),
  deleteGrpcRequest: vi.fn(),
  updateWebSocketRequestData: vi.fn(),
  deleteWebSocketRequest: vi.fn(),
  updateMqttRequestData: vi.fn(),
  deleteMqttRequest: vi.fn(),
  updateGraphqlRequestData: vi.fn(),
  deleteGraphqlRequest: vi.fn(),
  createRequestFolderRpc: vi.fn(async () => null),
  renameRequestFolderRpc: vi.fn(),
  deleteRequestFolderRpc: vi.fn(),
  renameRequestCollectionRpc: vi.fn(),
  deleteRequestCollectionRpc: vi.fn(),
  onSelectRequest: vi.fn(),
  onCreateRequest: vi.fn(),
  onSelectGrpcRequest: vi.fn(),
  onCreateGrpcRequest: vi.fn(),
  onSelectWebSocketRequest: vi.fn(),
  onCreateWebSocketRequest: vi.fn(),
  onSelectMqttRequest: vi.fn(),
  onCreateMqttRequest: vi.fn(),
  onSelectGraphqlRequest: vi.fn(),
  onCreateGraphqlRequest: vi.fn(),
  onSelectResponseExample: vi.fn(),
  onSelectGrpcResponseExample: vi.fn(),
  onSelectWsResponseExample: vi.fn(),
  onSelectMqttResponseExample: vi.fn(),
  onExportEntity: vi.fn(),
  onOpenCollectionVariables: vi.fn(),
  onOpenRequestCollectionOverview: vi.fn(),
  onOpenRequestFolderOverview: vi.fn(),
  onCreateWorkflowFromContainer: vi.fn(),
});

const ENVIRONMENTS_DATA: EnvironmentsData = {
  offers: EVERY_ROW_CONTROL.environments,
  sectionOpen: true,
  environments: [{ uid: 'env00001', name: 'Staging' }],
  activeEnvironmentId: null,
  defaultEnvironmentId: null,
  filterText: '',
};
const environmentsActions = (): EnvironmentsActions => ({
  setRenamingId: vi.fn(),
  confirmDelete: vi.fn(),
  renameEnvironment: vi.fn(),
  deleteEnvironment: vi.fn(),
  pickActiveEnvironment: vi.fn(),
  setDefaultEnvironment: vi.fn(),
  onSelectEnvironment: vi.fn(),
  onExportEntity: vi.fn(),
});

const SPECS_DATA: SpecsData = {
  offers: EVERY_ROW_CONTROL.specs,
  specs: [SPEC],
  sectionOpen: true,
  outlineOf: () => null,
  driftedSpecUids: new Set(),
  filterText: '',
  isExpandedKey: everyRowOpen,
};
const specsActions = (): SpecsActions => ({
  toggleExpand: vi.fn(),
  setRenamingId: vi.fn(),
  confirmDelete: vi.fn(),
  renameSpec: vi.fn(),
  deleteSpec: vi.fn(),
  renameSpecFile: vi.fn(),
  makeSpecRootFile: vi.fn(),
  deleteSpecFile: vi.fn(),
  onSelectSpec: vi.fn(),
});

const RULES_FILE_DATA: RulesFileData = {
  offers: EVERY_ROW_CONTROL.specs.rulesFile,
  sectionOpen: true,
  workspaceShown: true,
  fileExists: true,
  filterText: '',
};
const rulesFileActions = (): RulesFileActions => ({
  confirmDelete: vi.fn(),
  removeRulesFile: vi.fn(),
  onOpenRulesFile: vi.fn(),
});

const MOCKS_DATA: MocksData = {
  offers: EVERY_ROW_CONTROL.mocks,
  sectionOpen: true,
  mocks: [MOCK],
  runningMocks: [],
  filterText: '',
  isExpandedKey: everyRowOpen,
};
const mocksActions = (): MocksActions => ({
  toggleExpand: vi.fn(),
  confirmDelete: vi.fn(),
  renameMock: vi.fn(),
  duplicateMock: vi.fn(),
  deleteMock: vi.fn(),
  onSelectMock: vi.fn(),
});

const WORKFLOWS_DATA: WorkflowsData = {
  offers: EVERY_ROW_CONTROL.workflows,
  sectionOpen: true,
  liveWorkflows: [WORKFLOW],
  liveVariables: [],
  liveCaches: {},
  activeEnvironmentId: null,
  filterText: '',
  dirtyWorkflowUids: new Set(['wfl00001']),
  unresolvableWorkflowUids: new Set(),
};
const workflowsActions = (): WorkflowsActions => ({
  onSelectLiveWorkflow: vi.fn(),
  renameWorkflow: vi.fn(),
  deleteWorkflow: vi.fn(),
  confirmDelete: vi.fn(),
  onExportEntity: vi.fn(),
});

const openerActions = (): OpenerActions => ({
  onOpenVault: vi.fn(),
  onOpenWorkspaceVariables: vi.fn(),
  onOpenLiveVariables: vi.fn(),
  onOpenScriptPackages: vi.fn(),
});

// ── The rulers ──────────────────────────────────────────────────────

/** The same content under another identity, or another value: what a change of one input hands a builder. */
function another(value: unknown): unknown {
  if (value instanceof VariableResolver) return new VariableResolver();
  if (Array.isArray(value)) return [...value];
  if (value instanceof Map) return new Map(value);
  if (value instanceof Set) return new Set(value);
  if (typeof value === 'function') return () => value();
  if (typeof value === 'string') return `${value}x`;
  if (typeof value === 'boolean') return !value;
  if (value === null) return 'env00001';
  if (typeof value === 'object') return { ...value };
  throw new Error('no other value for this input');
}

/** One input changed, every other as it was. */
function withAnother<Data extends object>(data: Data, input: keyof Data): Data {
  return { ...data, [input]: another(data[input]) };
}

interface Tree<Data extends object, Actions extends object> {
  /** The list the builder hands back for these inputs. */
  use: (data: Data, actions: Actions) => unknown;
  data: Data;
  actions: () => Actions;
  /** The inputs the list is built from; every piece of the data when left out. */
  inputs?: ReadonlyArray<keyof Data & string>;
}

function inputsOf<Data extends object, Actions extends object>(
  tree: Tree<Data, Actions>,
): ReadonlyArray<keyof Data & string> {
  return tree.inputs ?? (Object.keys(tree.data) as Array<keyof Data & string>);
}

function pinTree<Data extends object, Actions extends object>(name: string, tree: Tree<Data, Actions>): void {
  describe(name, () => {
    it('is the same list when every action is another function', () => {
      const { result, rerender } = renderHook(({ actions }) => tree.use(tree.data, actions), {
        initialProps: { actions: tree.actions() },
        wrapper: Shell,
      });
      const first = result.current;

      rerender({ actions: tree.actions() });

      expect(result.current).toBe(first);
    });

    it.each(inputsOf(tree))('is built again when %s changes', (input) => {
      const actions = tree.actions();
      const { result, rerender } = renderHook(({ data }) => tree.use(data, actions), {
        initialProps: { data: tree.data },
        wrapper: Shell,
      });
      const first = result.current;

      rerender({ data: withAnother(tree.data, input) });

      expect(result.current).not.toBe(first);
    });
  });
}

pinTree<RulesData, RulesActions>('the rules tree', {
  use: (data, actions) => useRulesTreeNodes(data, actions),
  data: RULES_DATA,
  actions: rulesActions,
});

pinTree<TemplatesData, TemplatesActions>("the templates tree, the workspace's own", {
  use: (data, actions) => useTemplateTreeNodes(data, actions).templateNodes,
  data: TEMPLATES_DATA,
  actions: templatesActions,
});

pinTree<TemplatesData, TemplatesActions>('the templates tree, the system ones', {
  use: (data, actions) => useTemplateTreeNodes(data, actions).systemTemplateNodes,
  data: TEMPLATES_DATA,
  actions: templatesActions,
  // Of the offers they read one answer: whether a rule may be made from one.
  inputs: ['sectionOpen', 'isExpandedKey', 'filterText'],
});

pinTree<RequestsData, RequestsActions>('the requests tree', {
  use: (data, actions) => useRequestTreeNodes(data, actions),
  data: REQUESTS_DATA,
  actions: requestsActions,
});

pinTree<EnvironmentsData, EnvironmentsActions>('the environments list', {
  use: (data, actions) => useEnvironmentNodes(data, actions),
  data: ENVIRONMENTS_DATA,
  actions: environmentsActions,
});

pinTree<SpecsData, SpecsActions>('the specs list', {
  use: (data, actions) => useSpecNodes(data, actions),
  data: SPECS_DATA,
  actions: specsActions,
});

pinTree<RulesFileData, RulesFileActions>("the rules file's row", {
  use: (data, actions) => useRulesFileNode(data, actions),
  data: RULES_FILE_DATA,
  actions: rulesFileActions,
});

pinTree<MocksData, MocksActions>('the mocks list', {
  use: (data, actions) => useMockNodes(data, actions),
  data: MOCKS_DATA,
  actions: mocksActions,
});

pinTree<WorkflowsData, WorkflowsActions>('the workflows list', {
  use: (data, actions) => useWorkflowNodes(data, actions),
  data: WORKFLOWS_DATA,
  actions: workflowsActions,
});

describe('the opener rows', () => {
  it('are the same rows when every action is another function', () => {
    const { result, rerender } = renderHook(({ actions }) => useVariableSingletonNodes(actions), {
      initialProps: { actions: openerActions() },
      wrapper: Shell,
    });
    const first = result.current.vaultNode;

    rerender({ actions: openerActions() });

    expect(result.current.vaultNode).toBe(first);
  });
});

describe('a row pressed', () => {
  it('calls the function handed last, not the one its list was built with', () => {
    const built = rulesActions();
    const { result, rerender } = renderHook(({ actions }) => useRulesTreeNodes(RULES_DATA, actions), {
      initialProps: { actions: built },
      wrapper: Shell,
    });
    const newest = rulesActions();
    rerender({ actions: newest });

    result.current.find((row) => row.id === 'rule-rule0001')?.onOpen?.();

    expect(newest.onSelectRule).toHaveBeenCalledWith('rule0001');
    expect(built.onSelectRule).not.toHaveBeenCalled();
  });
});

describe('an action that is not handed', () => {
  it('leaves its entry out of a row, and the row is built again when it is handed', () => {
    const { onExportEntity: _left, ...withoutExport } = rulesActions();
    const { result, rerender } = renderHook(
      ({ actions }: { actions: RulesActions }) => useRulesTreeNodes(RULES_DATA, actions),
      { initialProps: { actions: withoutExport }, wrapper: Shell },
    );
    const ruleRow = (rows: TreeNode[]): TreeNode | undefined => rows.find((row) => row.id === 'rule-rule0001');
    expect(ruleRow(result.current)?.onExport).toBeUndefined();

    rerender({ actions: rulesActions() });

    expect(ruleRow(result.current)?.onExport).toBeDefined();
  });
});

describe('the dirty dot', () => {
  afterEach(() => {
    dirtyTone = '#ff7875';
  });

  const trees: Array<[string, () => unknown]> = [
    ['the rules tree', () => useRulesTreeNodes(RULES_DATA, RULES_ACTIONS)],
    ['the requests tree', () => useRequestTreeNodes(REQUESTS_DATA, REQUESTS_ACTIONS)],
    ['the workflows list', () => useWorkflowNodes(WORKFLOWS_DATA, WORKFLOWS_ACTIONS)],
  ];
  const RULES_ACTIONS = rulesActions();
  const REQUESTS_ACTIONS = requestsActions();
  const WORKFLOWS_ACTIONS = workflowsActions();

  it.each(trees)('follows the tone in %s', (_name, use) => {
    const { result, rerender } = renderHook(use, { wrapper: Shell });
    const first = result.current;

    dirtyTone = '#d4380d';
    rerender();

    expect(result.current).not.toBe(first);
  });
});

describe('a folded section', () => {
  const lists: Array<[string, () => unknown]> = [
    ['rules', () => useRulesTreeNodes({ ...RULES_DATA, sectionOpen: false }, rulesActions())],
    [
      'templates',
      () => useTemplateTreeNodes({ ...TEMPLATES_DATA, sectionOpen: false }, templatesActions()).templateNodes,
    ],
    [
      'system templates',
      () => useTemplateTreeNodes({ ...TEMPLATES_DATA, sectionOpen: false }, templatesActions()).systemTemplateNodes,
    ],
    ['requests', () => useRequestTreeNodes({ ...REQUESTS_DATA, sectionOpen: false }, requestsActions())],
    ['environments', () => useEnvironmentNodes({ ...ENVIRONMENTS_DATA, sectionOpen: false }, environmentsActions())],
    ['specs', () => useSpecNodes({ ...SPECS_DATA, sectionOpen: false }, specsActions())],
    ['mocks', () => useMockNodes({ ...MOCKS_DATA, sectionOpen: false }, mocksActions())],
    ['workflows', () => useWorkflowNodes({ ...WORKFLOWS_DATA, sectionOpen: false }, workflowsActions())],
  ];

  it.each(lists)('has no %s rows', (_name, use) => {
    const { result } = renderHook(use, { wrapper: Shell });

    expect(result.current).toEqual([]);
  });

  it("has no rules file's row", () => {
    const { result } = renderHook(
      () => useRulesFileNode({ ...RULES_FILE_DATA, sectionOpen: false }, rulesFileActions()),
      { wrapper: Shell },
    );

    expect(result.current).toBeNull();
  });
});
