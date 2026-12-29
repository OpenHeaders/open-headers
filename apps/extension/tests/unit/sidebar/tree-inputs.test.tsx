// @vitest-environment jsdom
/**
 * What a sidebar tree is read from: its data, and nothing else.
 *
 * A tree is handed data and actions. It is the same tree for as long as
 * the data is — whatever functions a render above happens to make anew —
 * and is read again when any one piece of its data changes: its rows are
 * walked again or are another list, or its face is another function. A row pressed calls the
 * function handed last. A folded section has no rows.
 *
 * Pins both directions for every tree: no action reads a tree again, and
 * no piece of data is left out of what does.
 */

import type { CollectionTree, LiveWorkflow, Mock, Spec } from '@openheaders/core/types';
import { VariableResolver } from '@openheaders/core/variables';
import { UiThemeProvider } from '@openheaders/ui/context/ui-theme';
import type { FaceOf, TreeRow } from '@openheaders/ui/workbench/components/sidebar/rows/tree-row';
import { useEnvironmentTree } from '@openheaders/ui/workbench/components/sidebar/trees/environments/use-environment-tree';
import { useMockTree } from '@openheaders/ui/workbench/components/sidebar/trees/mocks/use-mock-tree';
import { useRequestTree } from '@openheaders/ui/workbench/components/sidebar/trees/requests/use-request-tree';
import { useRulesTree } from '@openheaders/ui/workbench/components/sidebar/trees/rules/use-rules-tree';
import { useRulesFileTree } from '@openheaders/ui/workbench/components/sidebar/trees/rules-file/use-rules-file-tree';
import { useSpecTree } from '@openheaders/ui/workbench/components/sidebar/trees/specs/use-spec-tree';
import { useTemplateTrees } from '@openheaders/ui/workbench/components/sidebar/trees/templates/use-template-trees';
import { useWorkflowTree } from '@openheaders/ui/workbench/components/sidebar/trees/workflows/use-workflow-tree';
import type { TreeNode } from '@openheaders/ui/workbench/components/sidebar/types';
import { useVariableSingletonNodes } from '@openheaders/ui/workbench/components/sidebar/useVariableSingletonNodes';
import { cleanup, renderHook } from '@testing-library/react';
import { App as AntApp } from 'antd';
import type React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EVERY_ROW_CONTROL } from '../../helpers/row-offers';
import { facesOf } from '../../helpers/sidebar-tree';
import { makeTree } from '../arrival-trust/_trees';

vi.mock('@openheaders/ui/workbench/hooks/useCopyRequestSnippet', () => ({ useCopyRequestSnippet: () => copySnippet }));
vi.mock('@openheaders/ui/workbench/hooks/useConvertRequestToGraphql', () => ({
  useConvertRequestToGraphql: () => convertToGraphql,
}));

const { copySnippet, convertToGraphql, walks, counted } = vi.hoisted(() => {
  /** How often each tree's rows were walked, by tree. */
  const walks = new Map<string, number>();
  return {
    copySnippet: vi.fn(),
    convertToGraphql: vi.fn(),
    walks,
    counted:
      <Args extends unknown[], Result>(name: string, walk: (...args: Args) => Result) =>
      (...args: Args): Result => {
        walks.set(name, (walks.get(name) ?? 0) + 1);
        return walk(...args);
      },
  };
});

vi.mock('@openheaders/ui/workbench/components/sidebar/trees/rules/rule-rows', async (importActual) => {
  const actual =
    await importActual<typeof import('@openheaders/ui/workbench/components/sidebar/trees/rules/rule-rows')>();
  return { ...actual, rulesRows: counted('rules', actual.rulesRows) };
});
vi.mock('@openheaders/ui/workbench/components/sidebar/trees/templates/template-rows', async (importActual) => {
  const actual =
    await importActual<typeof import('@openheaders/ui/workbench/components/sidebar/trees/templates/template-rows')>();
  return {
    ...actual,
    templateRows: counted('templates', actual.templateRows),
    systemTemplateRows: counted('system templates', actual.systemTemplateRows),
  };
});
vi.mock('@openheaders/ui/workbench/components/sidebar/trees/requests/request-rows', async (importActual) => {
  const actual =
    await importActual<typeof import('@openheaders/ui/workbench/components/sidebar/trees/requests/request-rows')>();
  return { ...actual, requestRows: counted('requests', actual.requestRows) };
});
vi.mock('@openheaders/ui/workbench/components/sidebar/trees/environments/environment-rows', async (importActual) => {
  const actual =
    await importActual<
      typeof import('@openheaders/ui/workbench/components/sidebar/trees/environments/environment-rows')
    >();
  return { ...actual, environmentRows: counted('environments', actual.environmentRows) };
});
vi.mock('@openheaders/ui/workbench/components/sidebar/trees/specs/spec-rows', async (importActual) => {
  const actual =
    await importActual<typeof import('@openheaders/ui/workbench/components/sidebar/trees/specs/spec-rows')>();
  return { ...actual, specRows: counted('specs', actual.specRows) };
});
vi.mock('@openheaders/ui/workbench/components/sidebar/trees/rules-file/rules-file-rows', async (importActual) => {
  const actual =
    await importActual<
      typeof import('@openheaders/ui/workbench/components/sidebar/trees/rules-file/rules-file-rows')
    >();
  return { ...actual, rulesFileRows: counted('rules file', actual.rulesFileRows) };
});
vi.mock('@openheaders/ui/workbench/components/sidebar/trees/mocks/mock-rows', async (importActual) => {
  const actual =
    await importActual<typeof import('@openheaders/ui/workbench/components/sidebar/trees/mocks/mock-rows')>();
  return { ...actual, mockRows: counted('mocks', actual.mockRows) };
});
vi.mock('@openheaders/ui/workbench/components/sidebar/trees/workflows/workflow-rows', async (importActual) => {
  const actual =
    await importActual<typeof import('@openheaders/ui/workbench/components/sidebar/trees/workflows/workflow-rows')>();
  return { ...actual, workflowRows: counted('workflows', actual.workflowRows) };
});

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

type RulesData = Parameters<typeof useRulesTree>[0];
type RulesActions = Parameters<typeof useRulesTree>[1];
type TemplatesData = Parameters<typeof useTemplateTrees>[0];
type TemplatesActions = Parameters<typeof useTemplateTrees>[1];
type RequestsData = Parameters<typeof useRequestTree>[0];
type RequestsActions = Parameters<typeof useRequestTree>[1];
type EnvironmentsData = Parameters<typeof useEnvironmentTree>[0];
type EnvironmentsActions = Parameters<typeof useEnvironmentTree>[1];
type SpecsData = Parameters<typeof useSpecTree>[0];
type SpecsActions = Parameters<typeof useSpecTree>[1];
type RulesFileData = Parameters<typeof useRulesFileTree>[0];
type RulesFileActions = Parameters<typeof useRulesFileTree>[1];
type MocksData = Parameters<typeof useMockTree>[0];
type MocksActions = Parameters<typeof useMockTree>[1];
type WorkflowsData = Parameters<typeof useWorkflowTree>[0];
type WorkflowsActions = Parameters<typeof useWorkflowTree>[1];
type OpenerActions = Parameters<typeof useVariableSingletonNodes>[0];

const RULES_DATA: RulesData = {
  offers: EVERY_ROW_CONTROL.rules,
  sectionOpen: true,
  rules: [],
  localCollectionTrees: RULE_TREES,
  localCollections: RULE_TREES,
  pauseMarkers: new Map(),
  pausedUids: new Set(),
  unresolvableRuleUids: new Set(),
  resolver: new VariableResolver(),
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
  workspaceId: 'ws-payments',
  dirty: false,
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
  addresses: new Map(),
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

/** A tree as the rulers read it: the object handed back, its rows, and the face of a row of it. */
interface Read {
  tree: object;
  rows: readonly TreeRow[];
  faceOf: FaceOf;
}

interface Tree<Data extends object, Actions extends object> {
  /** The tree handed back for these inputs. */
  use: (data: Data, actions: Actions) => Read;
  /** The name its rows' walk is counted under. */
  walk: string;
  data: Data;
  actions: () => Actions;
  /** The inputs the tree is read from; every piece of the data when left out. */
  inputs?: ReadonlyArray<keyof Data & string>;
}

function inputsOf<Data extends object, Actions extends object>(
  tree: Tree<Data, Actions>,
): ReadonlyArray<keyof Data & string> {
  return tree.inputs ?? (Object.keys(tree.data) as Array<keyof Data & string>);
}

const walked = (name: string): number => walks.get(name) ?? 0;

function pinTree<Data extends object, Actions extends object>(name: string, tree: Tree<Data, Actions>): void {
  describe(name, () => {
    it('is the same tree, walked no more, when every action is another function', () => {
      const { result, rerender } = renderHook(({ actions }) => tree.use(tree.data, actions), {
        initialProps: { actions: tree.actions() },
        wrapper: Shell,
      });
      const first = result.current;
      const walks = walked(tree.walk);

      rerender({ actions: tree.actions() });

      expect(result.current.tree).toBe(first.tree);
      expect(result.current.faceOf).toBe(first.faceOf);
      expect(walked(tree.walk)).toBe(walks);
    });

    it.each(inputsOf(tree))('is read again when %s changes', (input) => {
      const actions = tree.actions();
      const { result, rerender } = renderHook(({ data }) => tree.use(data, actions), {
        initialProps: { data: tree.data },
        wrapper: Shell,
      });
      const first = result.current;
      const walks = walked(tree.walk);

      rerender({ data: withAnother(tree.data, input) });

      const readAgain =
        walked(tree.walk) > walks || result.current.rows !== first.rows || result.current.faceOf !== first.faceOf;
      expect(readAgain).toBe(true);
    });
  });
}

const read = (tree: { rows: readonly TreeRow[]; faceOf: FaceOf }): Read => ({
  tree,
  rows: tree.rows,
  faceOf: tree.faceOf,
});

pinTree<RulesData, RulesActions>('the rules tree', {
  use: (data, actions) => read(useRulesTree(data, actions)),
  walk: 'rules',
  data: RULES_DATA,
  actions: rulesActions,
});

pinTree<TemplatesData, TemplatesActions>("the templates tree, the workspace's own", {
  use: (data, actions) => read(useTemplateTrees(data, actions)),
  walk: 'templates',
  data: TEMPLATES_DATA,
  actions: templatesActions,
});

pinTree<TemplatesData, TemplatesActions>('the templates tree, the system ones', {
  use: (data, actions) => {
    const trees = useTemplateTrees(data, actions);
    return { tree: trees, rows: trees.systemRows, faceOf: trees.faceOf };
  },
  walk: 'system templates',
  data: TEMPLATES_DATA,
  actions: templatesActions,
  // Of the offers they read one answer: whether a rule may be made from one.
  inputs: ['sectionOpen', 'isExpandedKey', 'filterText'],
});

pinTree<RequestsData, RequestsActions>('the requests tree', {
  use: (data, actions) => read(useRequestTree(data, actions)),
  walk: 'requests',
  data: REQUESTS_DATA,
  actions: requestsActions,
});

pinTree<EnvironmentsData, EnvironmentsActions>('the environments list', {
  use: (data, actions) => read(useEnvironmentTree(data, actions)),
  walk: 'environments',
  data: ENVIRONMENTS_DATA,
  actions: environmentsActions,
});

pinTree<SpecsData, SpecsActions>('the specs list', {
  use: (data, actions) => read(useSpecTree(data, actions)),
  walk: 'specs',
  data: SPECS_DATA,
  actions: specsActions,
});

pinTree<RulesFileData, RulesFileActions>("the rules file's row", {
  use: (data, actions) => read(useRulesFileTree(data, actions)),
  walk: 'rules file',
  data: RULES_FILE_DATA,
  actions: rulesFileActions,
  // Of the offers it reads one answer: whether the file may be removed.
  inputs: ['sectionOpen', 'workspaceShown', 'fileExists', 'filterText'],
});

pinTree<MocksData, MocksActions>('the mocks list', {
  use: (data, actions) => read(useMockTree(data, actions)),
  walk: 'mocks',
  data: MOCKS_DATA,
  actions: mocksActions,
});

pinTree<WorkflowsData, WorkflowsActions>('the workflows list', {
  use: (data, actions) => read(useWorkflowTree(data, actions)),
  walk: 'workflows',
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
  it('calls the function handed last, not the one its tree was first handed', () => {
    const built = rulesActions();
    const { result, rerender } = renderHook(({ actions }) => useRulesTree(RULES_DATA, actions), {
      initialProps: { actions: built },
      wrapper: Shell,
    });
    const newest = rulesActions();
    rerender({ actions: newest });

    facesOf(result.current)
      .find((row) => row.id === 'rule-rule0001')
      ?.onOpen?.();

    expect(newest.onSelectRule).toHaveBeenCalledWith('rule0001');
    expect(built.onSelectRule).not.toHaveBeenCalled();
  });
});

describe('an action that is not handed', () => {
  it('leaves its entry out of a row, and the row carries it once it is handed', () => {
    const { onExportEntity: _left, ...withoutExport } = rulesActions();
    const { result, rerender } = renderHook(
      ({ actions }: { actions: RulesActions }) => useRulesTree(RULES_DATA, actions),
      { initialProps: { actions: withoutExport }, wrapper: Shell },
    );
    const ruleRow = (rows: TreeNode[]): TreeNode | undefined => rows.find((row) => row.id === 'rule-rule0001');
    expect(ruleRow(facesOf(result.current))?.onExport).toBeUndefined();

    rerender({ actions: rulesActions() });

    expect(ruleRow(facesOf(result.current))?.onExport).toBeDefined();
  });
});

describe('the dirty dot', () => {
  afterEach(() => {
    dirtyTone = '#ff7875';
  });

  const trees: Array<[string, () => unknown]> = [
    ['the rules tree', () => useRulesTree(RULES_DATA, RULES_ACTIONS).faceOf],
    ['the requests tree', () => useRequestTree(REQUESTS_DATA, REQUESTS_ACTIONS).faceOf],
    ['the workflows list', () => useWorkflowTree(WORKFLOWS_DATA, WORKFLOWS_ACTIONS).faceOf],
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
  const lists: Array<[string, () => readonly TreeRow[]]> = [
    ['rules', () => useRulesTree({ ...RULES_DATA, sectionOpen: false }, rulesActions()).rows],
    ['templates', () => useTemplateTrees({ ...TEMPLATES_DATA, sectionOpen: false }, templatesActions()).rows],
    [
      'system templates',
      () => useTemplateTrees({ ...TEMPLATES_DATA, sectionOpen: false }, templatesActions()).systemRows,
    ],
    ['requests', () => useRequestTree({ ...REQUESTS_DATA, sectionOpen: false }, requestsActions()).rows],
    [
      'environments',
      () => useEnvironmentTree({ ...ENVIRONMENTS_DATA, sectionOpen: false }, environmentsActions()).rows,
    ],
    ['specs', () => useSpecTree({ ...SPECS_DATA, sectionOpen: false }, specsActions()).rows],
    ['mocks', () => useMockTree({ ...MOCKS_DATA, sectionOpen: false }, mocksActions()).rows],
    ['workflows', () => useWorkflowTree({ ...WORKFLOWS_DATA, sectionOpen: false }, workflowsActions()).rows],
    ["rules file's", () => useRulesFileTree({ ...RULES_FILE_DATA, sectionOpen: false }, rulesFileActions()).rows],
  ];

  it.each(lists)('has no %s rows', (_name, use) => {
    const { result } = renderHook(use, { wrapper: Shell });

    expect(result.current).toEqual([]);
  });
});
