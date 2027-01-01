/**
 * RequestTabContent — renders the active request editor tab's pane.
 * Each case wires the matching draft slice to its tab component and
 * folds edits back into the draft via `setDraft`.
 */

import type { Collection } from '@openheaders/core/types';
import type { RequestRuntimeKind } from '@openheaders/core/capabilities';
import type React from 'react';
import type { OwnExecutionPlace } from '../../execution-place/local-place';
import type { AncestorScriptLevels, RequestAncestry } from '../request-container/ancestry';
import { scriptSlotFlagsOf, scriptSlotValuesOf, withScriptSlot } from '../script-editor/script-slots';
import type { InheritedSettingsView } from '../shared/inherited-settings/inherited-settings';
import AuthorizationTab from './AuthorizationTab';
import type { InheritedAuthAttribution } from './inherited-auth';
import BodyTab from './BodyTab';
import DocsTab from './DocsTab';
import type { Draft } from './draft';
import HeadersTab from './HeadersTab';
import type { KeyValueRowConflictBridge } from './KeyValueTable';
import ParamsTab from './ParamsTab';
import type { TabKey } from './request-tab-items';
import ScriptsTab from './ScriptsTab';
import type { UnsavedSections } from './section-unsaved';
import SettingsTab from './SettingsTab';
import SpecTab from './SpecTab';
import { type SettingsKnobKey, settingsSlice } from './settings-unsaved';

interface RequestTabContentProps {
  tab: TabKey;
  draft: Draft;
  setDraft: React.Dispatch<React.SetStateAction<Draft>>;
  /** The request's own place on this device — the Settings tab's Runs
   *  on row; kept at once, no part of the draft. Absent on a surface
   *  that shows no Settings tab (a saved example's request). */
  place?: OwnExecutionPlace;
  headerConflictBridge?: KeyValueRowConflictBridge;
  paramConflictBridge?: KeyValueRowConflictBridge;
  pathParamConflictBridge?: KeyValueRowConflictBridge;
  /** Editing-scope workspace — target for script-editor selection
   *  actions (Save to Package Library) and the Settings tab's
   *  per-workspace Script execution chooser. */
  workspaceId?: string | null;
  /** Open the Package Library tab (Scripts tab's Packages popover). */
  onOpenPackageLibrary?: () => void;
  /** Switch the editor's active sub-tab — drives the generated rows'
   *  "Go to …" jump links (Headers/Params → Authorization/Body/Settings). */
  onNavigateTab?: (tab: TabKey) => void;
  /** Settings knobs differing from the saved request — the Settings
   *  tab's salmon dots (see settings-unsaved.ts). */
  unsavedSettings?: ReadonlySet<SettingsKnobKey>;
  /** Per-section unsaved flags — feeds the Scripts tab's rail dots
   *  (see section-unsaved.ts). */
  unsavedSections?: UnsavedSections;
  /** The request's containing collection — the Spec tab reads its
   *  spec link. */
  collection?: Collection;
  /** Saved request name — the Spec tab's operation comparison reads it. */
  requestName?: string;
  /** Whether the person may make a spec — the Spec tab's import and the
   *  spec made there. Absent on a surface that shows no Spec tab. */
  mayCreateSpec?: boolean;
  /** What Inherit resolves to for this request — the Authorization
   *  tab's Inherit pane and the Headers / Params generated rows. */
  inheritedAuth?: InheritedAuthAttribution;
  /** The request's ancestor chain — the Authorization tab's Inherited
   *  group (default + named pool entries). */
  ancestry?: RequestAncestry | null;
  /** Opens a container's Authorization section — the Auth tab's
   *  "Edit in …" opener under Inherit. */
  onOpenContainerAuth?: (kind: 'collection' | 'folder', uid: string, name: string) => void;
  /** The ancestor levels whose scripts run around this request — the
   *  Scripts tab's "Runs after …" line. */
  ancestorScripts?: AncestorScriptLevels;
  /** Opens a container's Scripts section — the line's level links. */
  onOpenContainerScripts?: (kind: 'collection' | 'folder', uid: string, name: string) => void;
  /** The ancestor plane for the Settings tab — the chain's knobs as
   *  the rows' placeholders, with their source line and opener. */
  inheritedSettings?: InheritedSettingsView;
  /** The runtime whose knobs the Settings tab unlocks — `node` when the
   *  send is delegated to a place that applies them (the Execution
   *  Place plan); absent = this host's own runtime. */
  knobsRuntime?: RequestRuntimeKind;
}

const RequestTabContent: React.FC<RequestTabContentProps> = ({
  tab,
  draft,
  setDraft,
  place,
  headerConflictBridge,
  paramConflictBridge,
  pathParamConflictBridge,
  workspaceId,
  onOpenPackageLibrary,
  onNavigateTab,
  unsavedSettings,
  unsavedSections,
  collection,
  requestName,
  mayCreateSpec,
  inheritedAuth,
  ancestry,
  onOpenContainerAuth,
  ancestorScripts,
  onOpenContainerScripts,
  inheritedSettings,
  knobsRuntime,
}) => {
  switch (tab) {
    case 'docs':
      return <DocsTab value={draft.description} onChange={(description) => setDraft((d) => ({ ...d, description }))} />;
    case 'params':
      return (
        <ParamsTab
          rows={draft.params}
          onChange={(params) => setDraft((d) => ({ ...d, params }))}
          pathRows={draft.pathParams}
          onPathChange={(pathParams) => setDraft((d) => ({ ...d, pathParams }))}
          url={draft.url}
          auth={draft.auth}
          inheritedFrom={inheritedAuth}
          onNavigateTab={onNavigateTab}
          conflictBridge={paramConflictBridge}
          pathConflictBridge={pathParamConflictBridge}
        />
      );
    case 'authorization':
      return (
        <AuthorizationTab
          auth={draft.auth}
          onChange={(auth) => setDraft((d) => ({ ...d, auth }))}
          inheritedFrom={inheritedAuth}
          ancestry={ancestry}
          url={draft.url}
          onOpenContainerAuth={onOpenContainerAuth}
        />
      );
    case 'headers':
      return (
        <HeadersTab
          rows={draft.headers}
          onChange={(headers) => setDraft((d) => ({ ...d, headers }))}
          body={draft.body}
          auth={draft.auth}
          inheritedFrom={inheritedAuth}
          onNavigateTab={onNavigateTab}
          conflictBridge={headerConflictBridge}
        />
      );
    case 'body':
      return <BodyTab body={draft.body} onChange={(body) => setDraft((d) => ({ ...d, body }))} />;
    case 'scripts':
      return (
        <ScriptsTab
          scope="request"
          requestKind="http"
          scripts={scriptSlotValuesOf(draft)}
          onScriptChange={(kind, value) => setDraft((d) => withScriptSlot(d, kind, value))}
          unsaved={unsavedSections === undefined ? undefined : scriptSlotFlagsOf(unsavedSections)}
          workspaceId={workspaceId}
          onOpenPackageLibrary={onOpenPackageLibrary}
          ancestorScripts={ancestorScripts}
          onOpenContainerScripts={onOpenContainerScripts}
        />
      );
    case 'spec':
      return (
        <SpecTab
          workspaceId={workspaceId ?? null}
          collection={collection}
          requestName={requestName ?? ''}
          draft={draft}
          setDraft={setDraft}
          mayCreateSpec={mayCreateSpec === true}
        />
      );
    case 'settings':
      return (
        <SettingsTab
          workspaceId={workspaceId}
          unsaved={unsavedSettings}
          inherited={inheritedSettings}
          value={settingsSlice(draft)}
          {...(place !== undefined ? { place } : {})}
          onChange={(next) =>
            setDraft((d) => ({
              ...d,
              credentialsMode: next.credentialsMode,
              followRedirects: next.followRedirects,
              sslVerification: next.sslVerification,
              tlsMinVersion: next.tlsMinVersion,
              tlsMaxVersion: next.tlsMaxVersion,
              tlsCipherSuites: next.tlsCipherSuites,
              sniServerName: next.sniServerName,
              httpVersion: next.httpVersion,
              resolveToAddress: next.resolveToAddress,
              clientCertificateRef: next.clientCertificateRef,
              proxyMode: next.proxyMode,
              proxyUrl: next.proxyUrl,
              proxyCredentialRef: next.proxyCredentialRef,
              unixSocketPath: next.unixSocketPath,
              cookieJar: next.cookieJar,
              timeoutMs: next.timeoutMs,
              maxResponseBytes: next.maxResponseBytes,
              maxRedirects: next.maxRedirects,
              followOriginalHttpMethod: next.followOriginalHttpMethod,
              followAuthorizationHeader: next.followAuthorizationHeader,
            }))
          }
          {...(knobsRuntime !== undefined ? { knobsRuntime } : {})}
        />
      );
  }
};

export default RequestTabContent;
