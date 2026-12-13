/**
 * Spanish. Files mirror `catalogs/en/` one-to-one and land file by
 * file; keys not yet translated fall back to English per key at
 * runtime (`createTranslator`'s fallback catalog). The locale-lint
 * gate (`scripts/lint-locales.mjs`) holds every present file to the
 * translation laws. The es register contract lives in `shared.ts`.
 */

import type { Catalog } from '../../types';
import { desktop } from './desktop';
import { extension } from './extension';
import { onboarding } from './onboarding';
import { panel } from './panel';
import { panelConsole } from './panel-console';
import { panelDocs } from './panel-docs';
import { panelInspector } from './panel-inspector';
import { panelInspectorCookies } from './panel-inspector-cookies';
import { panelInspectorHeaders } from './panel-inspector-headers';
import { panelInspectorStreams } from './panel-inspector-streams';
import { panelNetwork } from './panel-network';
import { panelQuickEditor } from './panel-quick-editor';
import { panelStorage } from './panel-storage';
import { popup } from './popup';
import { shared } from './shared';
import { sharedAwareness } from './shared-awareness';
import { sharedChrome } from './shared-chrome';
import { sharedComponents } from './shared-components';
import { sharedConflicts } from './shared-conflicts';
import { sharedHeaderValidation } from './shared-header-validation';
import { sharedInfoCookies } from './shared-info-cookies';
import { sharedInfoHeaders } from './shared-info-headers';
import { sharedInfoStatus } from './shared-info-status';
import { sharedMergeEditor } from './shared-merge-editor';
import { sharedNotifications } from './shared-notifications';
import { sharedResolutionHints } from './shared-resolution-hints';
import { sharedWorkspace } from './shared-workspace';
import { tui } from './tui';
import { web } from './web';
import { workbench } from './workbench';
import { workbenchChrome } from './workbench-chrome';
import { workbenchChromeSidebar } from './workbench-chrome-sidebar';
import { workbenchChromeWorkspace } from './workbench-chrome-workspace';
import { workbenchDocs } from './workbench-docs';
import { workbenchDocsDebugMode } from './workbench-docs-debug-mode';
import { workbenchDocsDiagrams } from './workbench-docs-diagrams';
import { workbenchDocsOverviews } from './workbench-docs-overviews';
import { workbenchDocsSystemStatus } from './workbench-docs-system-status';
import { workbenchDocsVariables } from './workbench-docs-variables';
import { workbenchEditors } from './workbench-editors';
import { workbenchEditorsGraphql } from './workbench-editors-graphql';
import { workbenchEditorsGrpc } from './workbench-editors-grpc';
import { workbenchEditorsMock } from './workbench-editors-mock';
import { workbenchEditorsMqtt } from './workbench-editors-mqtt';
import { workbenchEditorsRequest } from './workbench-editors-request';
import { workbenchEditorsRule } from './workbench-editors-rule';
import { workbenchEditorsSpec } from './workbench-editors-spec';
import { workbenchEditorsWebsocket } from './workbench-editors-websocket';
import { workbenchImportExport } from './workbench-import-export';
import { workbenchLive } from './workbench-live';
import { workbenchScriptPackages } from './workbench-script-packages';
import { workbenchServerAdmin } from './workbench-server-admin';
import { workbenchSettings } from './workbench-settings';
import { workbenchSettingsDefs } from './workbench-settings-defs';
import { workbenchSettingsDefsDevpanel } from './workbench-settings-defs-devpanel';
import { workbenchSettingsDefsKeyboard } from './workbench-settings-defs-keyboard';
import { workbenchSettingsPanes } from './workbench-settings-panes';
import { workbenchTrustedRoots } from './workbench-trusted-roots';
import { workbenchVariables } from './workbench-variables';

// Explicit annotation (not `as const satisfies`): the merged literal
// type crossed tsc's declaration-serialization ceiling (TS7056), and
// nothing narrows on this export — `en` alone carries the key type.
export const es: Catalog = {
  ...desktop,
  ...extension,
  ...onboarding,
  ...panel,
  ...panelConsole,
  ...panelDocs,
  ...panelInspector,
  ...panelInspectorCookies,
  ...panelInspectorHeaders,
  ...panelInspectorStreams,
  ...panelNetwork,
  ...panelQuickEditor,
  ...panelStorage,
  ...popup,
  ...shared,
  ...sharedAwareness,
  ...sharedChrome,
  ...sharedComponents,
  ...sharedConflicts,
  ...sharedHeaderValidation,
  ...sharedInfoCookies,
  ...sharedInfoHeaders,
  ...sharedInfoStatus,
  ...sharedMergeEditor,
  ...sharedNotifications,
  ...sharedResolutionHints,
  ...sharedWorkspace,
  ...tui,
  ...web,
  ...workbench,
  ...workbenchChrome,
  ...workbenchChromeSidebar,
  ...workbenchChromeWorkspace,
  ...workbenchServerAdmin,
  ...workbenchDocs,
  ...workbenchDocsDebugMode,
  ...workbenchDocsDiagrams,
  ...workbenchDocsOverviews,
  ...workbenchDocsSystemStatus,
  ...workbenchDocsVariables,
  ...workbenchEditors,
  ...workbenchEditorsGraphql,
  ...workbenchEditorsMock,
  ...workbenchEditorsGrpc,
  ...workbenchEditorsMqtt,
  ...workbenchEditorsRequest,
  ...workbenchEditorsRule,
  ...workbenchEditorsSpec,
  ...workbenchEditorsWebsocket,
  ...workbenchImportExport,
  ...workbenchLive,
  ...workbenchScriptPackages,
  ...workbenchSettings,
  ...workbenchSettingsDefs,
  ...workbenchSettingsDefsDevpanel,
  ...workbenchSettingsDefsKeyboard,
  ...workbenchSettingsPanes,
  ...workbenchTrustedRoots,
  ...workbenchVariables,
};
