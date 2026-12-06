/**
 * The workbench's Docs pages — the one list its Docs window, its "?"
 * buttons and its (i) cards read.
 *
 * The pages stand under the areas they are about, each area by the name
 * and the mark the app gives it — the sidebar's own views among them. A page's `id`
 * and its parts' ids are what `openDocs(id)` lands on; `WorkbenchDocId`
 * is exactly those, so an id no page holds does not compile. The order
 * here is the order of Contents and of Previous / Next.
 */

import {
  ApiOutlined,
  AppstoreOutlined,
  BugOutlined,
  BulbOutlined,
  ClockCircleOutlined,
  CodeOutlined,
  DashboardOutlined,
  DeploymentUnitOutlined,
  FilterOutlined,
  ForwardOutlined,
  FunctionOutlined,
  LayoutOutlined,
  LinkOutlined,
  ProfileOutlined,
  RadarChartOutlined,
  ReadOutlined,
  RocketOutlined,
  SendOutlined,
  SisternodeOutlined,
  StopOutlined,
  SwapOutlined,
  TagsOutlined,
  ThunderboltOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import { hasCapability } from '@openheaders/core/capabilities';
import { FILTER_SYNTAX_AREA } from '@openheaders/ui/panel/components/docs/registry';
import { ApiRequestsIcon, KeyboardIcon, RequestRulesIcon, VariablesIcon } from '@openheaders/ui/shared/icons';
import { buildDocIndex, type DocArea, type DocIdOf } from '@openheaders/ui/shared/docs/registry';
import { OpenHeadersMark } from './OpenHeadersMark';
import {
  ActionsSection,
  ApiRequestsOverviewSection,
  BlockSection,
  ComparisonSection,
  ConditionsSection,
  DebugModeSection,
  DelaySection,
  ExecutionSection,
  HeaderActionsSection,
  InjectSection,
  KeyboardShortcutsSection,
  LimitationsSection,
  ResponseSection,
  MultiTabSection,
  ParadigmSection,
  QueryParamSection,
  RedirectSection,
  RequestBodySection,
  RequestTrackingSection,
  ResourceTypesSection,
  RoadmapSection,
  SystemStatusSection,
  VariablesSection,
  WorkflowsOverviewSection,
} from './sections';

export const DOC_AREAS = [
  {
    id: 'open-headers',
    nameKey: 'workbench.docs.nav.area.openHeaders',
    summaryKey: 'workbench.docs.nav.area.openHeaders.summary',
    mark: <OpenHeadersMark />,
    groups: [
      {
        sections: [
          {
            id: 'paradigm',
            titleKey: 'workbench.docs.nav.paradigm.title',
            summaryKey: 'workbench.docs.nav.paradigm.summary',
            icon: <BulbOutlined />,
            Component: ParadigmSection,
          },
          {
            id: 'comparison',
            titleKey: 'workbench.docs.nav.comparison.title',
            summaryKey: 'workbench.docs.nav.comparison.summary',
            icon: <SwapOutlined />,
            Component: ComparisonSection,
          },
          {
            id: 'roadmap',
            titleKey: 'workbench.docs.nav.roadmap.title',
            summaryKey: 'workbench.docs.nav.roadmap.summary',
            icon: <RocketOutlined />,
            Component: RoadmapSection,
          },
        ],
      },
    ],
  },
  {
    id: 'http-rules',
    nameKey: 'workbench.sidebar.view.httpRules',
    summaryKey: 'workbench.docs.nav.area.httpRules.summary',
    mark: <RequestRulesIcon />,
    groups: [
      {
        labelKey: 'workbench.docs.nav.group.concepts',
        sections: [
          {
            id: 'conditions',
            titleKey: 'workbench.docs.nav.conditions.title',
            summaryKey: 'workbench.docs.nav.conditions.summary',
            icon: <FilterOutlined />,
            Component: ConditionsSection,
            parts: [
              { id: 'url-pattern', titleKey: 'workbench.docs.body.conditions.urlPatternTitle' },
              { id: 'url-regex', titleKey: 'workbench.docs.body.conditions.urlRegexTitle' },
              { id: 'request-domains', titleKey: 'workbench.docs.body.conditions.requestDomainsTitle' },
              { id: 'exclude-domains', titleKey: 'workbench.docs.body.conditions.excludeDomainsTitle' },
              { id: 'initiator-domains', titleKey: 'workbench.docs.body.conditions.initiatorDomainsTitle' },
              { id: 'methods', titleKey: 'workbench.docs.body.conditions.methodsTitle' },
              { id: 'condition-resource-types', titleKey: 'workbench.docs.body.conditions.resourceTypesTitle' },
              { id: 'domain-type', titleKey: 'workbench.docs.body.conditions.domainTypeTitle' },
              { id: 'headers', titleKey: 'workbench.docs.body.conditions.headersTitle' },
            ],
          },
          {
            id: 'actions',
            titleKey: 'workbench.docs.nav.actions.title',
            summaryKey: 'workbench.docs.nav.actions.summary',
            icon: <ThunderboltOutlined />,
            Component: ActionsSection,
            parts: [
              { id: 'modify-request', titleKey: 'workbench.docs.body.actions.modifyRequestTitle' },
              { id: 'modify-response', titleKey: 'workbench.docs.body.actions.modifyResponseTitle' },
              { id: 'run-code', titleKey: 'workbench.docs.body.actions.runCodeTitle' },
            ],
          },
          {
            id: 'request-tracking',
            titleKey: 'workbench.docs.nav.requestTracking.title',
            summaryKey: 'workbench.docs.nav.requestTracking.summary',
            icon: <RadarChartOutlined />,
            Component: RequestTrackingSection,
          },
          {
            id: 'execution',
            titleKey: 'workbench.docs.nav.execution.title',
            summaryKey: 'workbench.docs.nav.execution.summary',
            icon: <DeploymentUnitOutlined />,
            Component: ExecutionSection,
          },
        ],
      },
      {
        labelKey: 'workbench.docs.nav.group.modifyRequests',
        sections: [
          {
            id: 'header-actions',
            titleKey: 'workbench.docs.nav.headerActions.title',
            summaryKey: 'workbench.docs.nav.headerActions.summary',
            icon: <ProfileOutlined />,
            Component: HeaderActionsSection,
            parts: [
              { id: 'override', titleKey: 'workbench.docs.body.headerActions.overrideTitle' },
              { id: 'append', titleKey: 'workbench.docs.body.headerActions.appendTitle' },
              { id: 'remove', titleKey: 'workbench.docs.body.headerActions.removeTitle' },
              { id: 'merge', titleKey: 'workbench.docs.body.headerActions.mergeTitle' },
            ],
          },
          {
            id: 'block',
            titleKey: 'workbench.docs.nav.block.title',
            summaryKey: 'workbench.docs.nav.block.summary',
            icon: <StopOutlined />,
            Component: BlockSection,
          },
          {
            id: 'redirect',
            titleKey: 'workbench.docs.nav.redirect.title',
            summaryKey: 'workbench.docs.nav.redirect.summary',
            icon: <ForwardOutlined />,
            Component: RedirectSection,
            parts: [
              { id: 'redirect-url', titleKey: 'workbench.docs.body.redirect.staticTitle' },
              { id: 'redirect-regex', titleKey: 'workbench.docs.body.redirect.regexTitle' },
            ],
          },
          {
            id: 'query-param',
            titleKey: 'workbench.docs.nav.queryParam.title',
            summaryKey: 'workbench.docs.nav.queryParam.summary',
            icon: <LinkOutlined />,
            Component: QueryParamSection,
            parts: [
              { id: 'qp-add', titleKey: 'workbench.docs.body.queryParam.addTitle' },
              { id: 'qp-override', titleKey: 'workbench.docs.body.queryParam.replaceOnlyTitle' },
              { id: 'qp-remove', titleKey: 'workbench.docs.body.queryParam.removeTitle' },
              { id: 'qp-remove-all', titleKey: 'workbench.docs.body.queryParam.removeAllTitle' },
            ],
          },
          {
            id: 'request-body',
            titleKey: 'workbench.docs.nav.requestBody.title',
            summaryKey: 'workbench.docs.nav.requestBody.summary',
            icon: <SendOutlined />,
            Component: RequestBodySection,
            parts: [
              { id: 'request-body-static', titleKey: 'workbench.docs.body.requestBody.staticTitle' },
              { id: 'request-body-dynamic', titleKey: 'workbench.docs.body.requestBody.dynamicTitle' },
              { id: 'request-body-graphql', titleKey: 'workbench.docs.body.requestBody.graphqlTitle' },
            ],
          },
        ],
      },
      {
        labelKey: 'workbench.docs.nav.group.modifyResponses',
        sections: [
          {
            id: 'response',
            titleKey: 'workbench.docs.nav.response.title',
            summaryKey: 'workbench.docs.nav.response.summary',
            icon: <ApiOutlined />,
            Component: ResponseSection,
            parts: [
              { id: 'response-static', titleKey: 'workbench.docs.body.response.staticTitle' },
              { id: 'response-dynamic', titleKey: 'workbench.docs.body.response.dynamicTitle' },
              { id: 'response-graphql', titleKey: 'workbench.docs.body.response.graphqlTitle' },
            ],
          },
        ],
      },
      {
        labelKey: 'workbench.docs.nav.group.runCode',
        sections: [
          {
            id: 'inject',
            titleKey: 'workbench.docs.nav.inject.title',
            summaryKey: 'workbench.docs.nav.inject.summary',
            icon: <CodeOutlined />,
            Component: InjectSection,
            parts: [
              { id: 'inject-script', titleKey: 'workbench.docs.body.inject.scriptTitle' },
              { id: 'inject-css', titleKey: 'workbench.docs.body.inject.cssTitle' },
            ],
          },
          {
            id: 'delay',
            titleKey: 'workbench.docs.nav.delay.title',
            summaryKey: 'workbench.docs.nav.delay.summary',
            icon: <ClockCircleOutlined />,
            Component: DelaySection,
          },
        ],
      },
      {
        labelKey: 'workbench.docs.nav.group.reference',
        sections: [
          {
            id: 'resource-types',
            titleKey: 'workbench.docs.nav.resourceTypes.title',
            summaryKey: 'workbench.docs.nav.resourceTypes.summary',
            icon: <TagsOutlined />,
            Component: ResourceTypesSection,
          },
          {
            id: 'limitations',
            titleKey: 'workbench.docs.nav.limitations.title',
            summaryKey: 'workbench.docs.nav.limitations.summary',
            icon: <WarningOutlined />,
            Component: LimitationsSection,
          },
        ],
      },
    ],
  },
  {
    id: 'api-requests',
    nameKey: 'workbench.sidebar.view.apiRequests',
    summaryKey: 'workbench.docs.nav.area.apiRequests.summary',
    mark: <ApiRequestsIcon />,
    groups: [
      {
        sections: [
          {
            id: 'api-requests-overview',
            titleKey: 'workbench.docs.nav.apiRequestsOverview.title',
            summaryKey: 'workbench.docs.nav.apiRequestsOverview.summary',
            icon: <ReadOutlined />,
            Component: ApiRequestsOverviewSection,
            parts: [
              { id: 'api-requests-sidebar', titleKey: 'workbench.docs.body.apiRequests.sidebarTitle' },
              { id: 'api-requests-editor', titleKey: 'workbench.toolWindows.info.apiRequests.editorHeading' },
              { id: 'api-requests-can', titleKey: 'workbench.docs.body.apiRequests.canTitle' },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'workflows',
    nameKey: 'workbench.sidebar.view.workflows',
    summaryKey: 'workbench.docs.nav.area.workflows.summary',
    mark: <SisternodeOutlined />,
    groups: [
      {
        sections: [
          {
            id: 'workflows-overview',
            titleKey: 'workbench.docs.nav.workflowsOverview.title',
            summaryKey: 'workbench.docs.nav.workflowsOverview.summary',
            icon: <ReadOutlined />,
            Component: WorkflowsOverviewSection,
            parts: [
              { id: 'workflows-sidebar', titleKey: 'workbench.docs.body.workflows.sidebarTitle' },
              { id: 'workflows-steps', titleKey: 'workbench.editors.live.overview.stepsTitle' },
              { id: 'workflows-runs', titleKey: 'workbench.editors.live.history.title' },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'variables',
    nameKey: 'workbench.sidebar.view.variables',
    summaryKey: 'workbench.docs.nav.area.variables.summary',
    mark: <VariablesIcon />,
    groups: [
      {
        sections: [
          {
            id: 'variables',
            titleKey: 'workbench.docs.nav.variables.title',
            summaryKey: 'workbench.docs.nav.variables.summary',
            icon: <FunctionOutlined />,
            Component: VariablesSection,
            parts: [
              { id: 'variables-scopes', titleKey: 'workbench.docs.body.variables.scopesHeading' },
              { id: 'variables-vault', titleKey: 'workbench.docs.body.variables.vaultHeading', within: 'variables-scopes' },
              { id: 'variables-environment', titleKey: 'workbench.docs.body.variables.environmentHeading', within: 'variables-scopes' },
              { id: 'variables-collection', titleKey: 'workbench.docs.body.variables.collectionHeading', within: 'variables-scopes' },
              { id: 'variables-workspace', titleKey: 'workbench.docs.body.variables.workspaceHeading', within: 'variables-scopes' },
              { id: 'variables-live', titleKey: 'workbench.docs.body.variables.liveHeading', within: 'variables-scopes' },
              { id: 'variables-priority', titleKey: 'workbench.docs.body.variables.priorityHeading' },
              { id: 'variables-rules', titleKey: 'workbench.docs.body.variables.rulesHeading' },
              { id: 'variables-requests', titleKey: 'workbench.docs.body.variables.requestsHeading' },
              { id: 'variables-workflows', titleKey: 'workbench.docs.body.variables.workflowsHeading' },
              { id: 'variables-namespaces', titleKey: 'workbench.docs.body.variables.namespacesHeading' },
              { id: 'variables-inspecting', titleKey: 'workbench.docs.body.variables.inspectingHeading' },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'workbench',
    nameKey: 'workbench.docs.nav.area.workbench',
    summaryKey: 'workbench.docs.nav.area.workbench.summary',
    mark: <LayoutOutlined />,
    groups: [
      {
        sections: [
          {
            id: 'multi-tab',
            titleKey: 'workbench.docs.nav.multiTab.title',
            summaryKey: 'workbench.docs.nav.multiTab.summary',
            icon: <AppstoreOutlined />,
            Component: MultiTabSection,
          },
          {
            id: 'system-status',
            titleKey: 'workbench.docs.nav.systemStatus.title',
            summaryKey: 'workbench.docs.nav.systemStatus.summary',
            icon: <DashboardOutlined />,
            Component: SystemStatusSection,
          },
          {
            id: 'debug-mode',
            titleKey: 'workbench.docs.nav.debugMode.title',
            summaryKey: 'workbench.docs.nav.debugMode.summary',
            icon: <BugOutlined />,
            Component: DebugModeSection,
          },
          {
            id: 'keyboard-shortcuts',
            titleKey: 'workbench.docs.nav.keyboardShortcuts.title',
            summaryKey: 'workbench.docs.nav.keyboardShortcuts.summary',
            icon: <KeyboardIcon />,
            Component: KeyboardShortcutsSection,
          },
        ],
      },
    ],
  },
] as const satisfies readonly DocArea[];

/** A page of the workbench's Docs, or a part of one. */
export type WorkbenchDocId = DocIdOf<typeof DOC_AREAS>;

/** The workbench's own pages, for a caller that asks about an id. */
export const WORKBENCH_DOCS = buildDocIndex(DOC_AREAS);

/**
 * Whether this host's Docs window holds the Filter Syntax pages. They
 * are the read behind the filter box's `(i)`, and the workbench draws
 * that box in the Traffic Monitor and the tabs it opens — so the pages
 * ride with the capability the Traffic Monitor does. A host's
 * capability is there once its entry has run: read this from a
 * component, never as a module loads.
 */
export function hostHasFilterSyntaxPages(): boolean {
  return hasCapability('liveNetwork');
}

/** Every area a Docs window can hold: the workbench's own, and Filter
 *  Syntax last. The list of a host that draws the filter box — the
 *  DevTools panel always, the workbench where it has the Traffic
 *  Monitor. */
export const DOC_AREAS_WITH_FILTER_SYNTAX: readonly DocArea[] = [...DOC_AREAS, FILTER_SYNTAX_AREA];

/** The pages this host's Docs window holds: every host's own, and the
 *  Filter Syntax area last where the host has it. */
export function hostDocAreas(): readonly DocArea[] {
  return hostHasFilterSyntaxPages() ? DOC_AREAS_WITH_FILTER_SYNTAX : DOC_AREAS;
}
