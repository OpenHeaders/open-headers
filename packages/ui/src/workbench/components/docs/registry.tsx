/**
 * The workbench's Docs pages — the one list its Docs window, its "?"
 * buttons and its (i) cards read.
 *
 * A page's `id` and its parts' ids are what `openDocs(id)` lands on;
 * `WorkbenchDocId` is exactly those, so an id no page holds does not
 * compile. The order here is the order of Contents and of Previous /
 * Next.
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
  LinkOutlined,
  ProfileOutlined,
  RadarChartOutlined,
  RocketOutlined,
  SendOutlined,
  StopOutlined,
  SwapOutlined,
  TagsOutlined,
  ThunderboltOutlined,
  WarningOutlined,
} from '@ant-design/icons';
import { hasCapability } from '@openheaders/core/capabilities';
import { FILTER_SYNTAX_SECTION } from '@openheaders/ui/panel/components/docs/registry';
import { KeyboardIcon } from '@openheaders/ui/shared/icons';
import { buildDocIndex, type DocGroup, type DocIdOf } from '@openheaders/ui/shared/docs/registry';
import {
  ActionsSection,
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
} from './sections';

export const DOC_GROUPS = [
  {
    id: 'open-headers',
    labelKey: 'workbench.docs.nav.group.openHeaders',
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
  {
    id: 'concepts',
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
    ],
  },
  {
    id: 'modify-requests',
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
    id: 'modify-responses',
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
    id: 'run-code',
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
    id: 'reference',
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
        id: 'keyboard-shortcuts',
        titleKey: 'workbench.docs.nav.keyboardShortcuts.title',
        summaryKey: 'workbench.docs.nav.keyboardShortcuts.summary',
        icon: <KeyboardIcon />,
        Component: KeyboardShortcutsSection,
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
] as const satisfies readonly DocGroup[];

/** A page of the workbench's Docs, or a part of one. */
export type WorkbenchDocId = DocIdOf<typeof DOC_GROUPS>;

/** The workbench's own pages, for a caller that asks about an id. */
export const WORKBENCH_DOCS = buildDocIndex(DOC_GROUPS);

/**
 * Whether this host's Docs window holds the Filter Syntax page. The
 * page is the read behind the filter box's `(i)`, and the workbench
 * draws that box in the Traffic Monitor and the tabs it opens — so the
 * page rides with the capability the Traffic Monitor does. A host's
 * capability is there once its entry has run: read this from a
 * component, never as a module loads.
 */
export function hostHasFilterSyntaxPage(): boolean {
  return hasCapability('liveNetwork');
}

const FILTER_SYNTAX_GROUP_ID = 'reference';

/** The pages this host's Docs window holds: every host's own, and
 *  Filter Syntax closing the Reference group where the host has it. */
export function hostDocGroups(): readonly DocGroup[] {
  if (!hostHasFilterSyntaxPage()) return DOC_GROUPS;
  return DOC_GROUPS.map(
    (group): DocGroup =>
      group.id === FILTER_SYNTAX_GROUP_ID ? { ...group, sections: [...group.sections, FILTER_SYNTAX_SECTION] } : group,
  );
}

/** Default section opened on first mount when no deep-link is pending. */
export const DEFAULT_SECTION_ID: WorkbenchDocId = 'paradigm';
