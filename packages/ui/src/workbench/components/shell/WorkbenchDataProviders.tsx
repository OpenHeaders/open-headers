/**
 * WorkbenchDataProviders — the data of the workspace this tab edits.
 * Every provider a workbench surface reads, each bound to the tab's
 * editing-scope workspace, so all of them show the same one before the
 * shell mounts.
 */

import {
  EnvironmentProvider,
  FilesProvider,
  LiveVariablesProvider,
  LiveWorkflowsProvider,
  OAuthBundlesProvider,
  PauseMarkersProvider,
  RequestsProvider,
  RuleProvider,
  VaultProvider,
  WorkspaceVariablesProvider,
} from '@openheaders/ui/context';
import type React from 'react';
import { EditingScopeWorkspaceProvider } from '../../hooks/EditingScopeWorkspaceContext';
import { SurfaceWorkspaceAdoptProvider } from '../../hooks/SurfaceWorkspaceAdoptContext';
import { InspectorNavProvider } from '../../hooks/useInspectorNav';
import WorkbenchFilterSyntaxDocs from './WorkbenchFilterSyntaxDocs';

interface WorkbenchDataProvidersProps {
  /** The workspace this tab edits. */
  workspaceId: string | null;
  /** Snaps this surface onto the active workspace after a back-end switch. */
  adopt: React.ComponentProps<typeof SurfaceWorkspaceAdoptProvider>['adopt'];
  children: React.ReactNode;
}

const WorkbenchDataProviders: React.FC<WorkbenchDataProvidersProps> = ({ workspaceId, adopt, children }) => (
  <SurfaceWorkspaceAdoptProvider adopt={adopt}>
    <EditingScopeWorkspaceProvider workspaceId={workspaceId}>
      <PauseMarkersProvider surfaceId="workbench" activeWorkspaceIdOverride={workspaceId}>
        <RuleProvider surfaceId="workbench" activeWorkspaceIdOverride={workspaceId}>
          <EnvironmentProvider surfaceId="workbench" activeWorkspaceIdOverride={workspaceId}>
            <WorkspaceVariablesProvider surfaceId="workbench" activeWorkspaceIdOverride={workspaceId}>
              <VaultProvider surfaceId="workbench" activeWorkspaceIdOverride={workspaceId}>
                <LiveVariablesProvider surfaceId="workbench" activeWorkspaceIdOverride={workspaceId}>
                  <LiveWorkflowsProvider surfaceId="workbench" activeWorkspaceIdOverride={workspaceId}>
                    <RequestsProvider surfaceId="workbench" activeWorkspaceIdOverride={workspaceId}>
                      <FilesProvider activeWorkspaceIdOverride={workspaceId}>
                        <OAuthBundlesProvider surfaceId="workbench" activeWorkspaceIdOverride={workspaceId}>
                          <InspectorNavProvider>
                            <WorkbenchFilterSyntaxDocs>{children}</WorkbenchFilterSyntaxDocs>
                          </InspectorNavProvider>
                        </OAuthBundlesProvider>
                      </FilesProvider>
                    </RequestsProvider>
                  </LiveWorkflowsProvider>
                </LiveVariablesProvider>
              </VaultProvider>
            </WorkspaceVariablesProvider>
          </EnvironmentProvider>
        </RuleProvider>
      </PauseMarkersProvider>
    </EditingScopeWorkspaceProvider>
  </SurfaceWorkspaceAdoptProvider>
);

export default WorkbenchDataProviders;
