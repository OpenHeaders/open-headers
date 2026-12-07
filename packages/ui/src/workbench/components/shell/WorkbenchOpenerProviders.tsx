/**
 * WorkbenchOpenerProviders — what a component deep in the workbench
 * reaches the shell through: the environment switcher, the openers of
 * Settings, the administration console, the Vault, the rules file and a
 * workflow's tab, a pasted text's import, the workspace switch, and the
 * one popover host every `{{reference}}` on the page shares, with what
 * its cards may write, what a script's "Save to Package Library" may,
 * what a multipart body's file cell may, and what the OAuth editor may
 * do to an access token.
 */

import type React from 'react';
import { ImportTextProvider } from '../../hooks/ImportTextContext';
import { OpenRulesFileProvider } from '../../hooks/OpenRulesFileContext';
import { OpenServerAdminProvider } from '../../hooks/OpenServerAdminContext';
import { OpenSettingsProvider } from '../../hooks/OpenSettingsContext';
import { OpenVaultProvider } from '../../hooks/OpenVaultContext';
import { SwitchWorkspaceProvider } from '../../hooks/SwitchWorkspaceContext';
import { WorkflowOpenersProvider } from '../../hooks/WorkflowOpenersContext';
import { FileOffersProvider } from '../../offers/FileOffersContext';
import { SaveToPackageOffersProvider } from '../../offers/SaveToPackageOffersContext';
import { TokenOffersProvider } from '../../offers/TokenOffersContext';
import { VariableOffersProvider } from '../../offers/VariableOffersContext';
import { EnvSwitcherProvider } from '../../services/env-switcher';
import { VariablePopoverProvider } from '../template-input/VariablePopoverHost';

interface WorkbenchOpenerProvidersProps {
  collectionContext: React.ComponentProps<typeof EnvSwitcherProvider>['collectionContext'];
  openSettings: React.ComponentProps<typeof OpenSettingsProvider>['openSettings'];
  openServerAdmin: React.ComponentProps<typeof OpenServerAdminProvider>['openServerAdmin'];
  openVault: React.ComponentProps<typeof OpenVaultProvider>['openVault'];
  openRulesFile: React.ComponentProps<typeof OpenRulesFileProvider>['openRulesFile'];
  importText: React.ComponentProps<typeof ImportTextProvider>['importText'];
  switchWorkspace: React.ComponentProps<typeof SwitchWorkspaceProvider>['switchWorkspace'];
  workflowOpeners: React.ComponentProps<typeof WorkflowOpenersProvider>['openers'];
  variableOffers: React.ComponentProps<typeof VariableOffersProvider>['offers'];
  saveToPackageOffers: React.ComponentProps<typeof SaveToPackageOffersProvider>['offers'];
  fileOffers: React.ComponentProps<typeof FileOffersProvider>['offers'];
  tokenOffers: React.ComponentProps<typeof TokenOffersProvider>['offers'];
  children: React.ReactNode;
}

const WorkbenchOpenerProviders: React.FC<WorkbenchOpenerProvidersProps> = ({
  collectionContext,
  openSettings,
  openServerAdmin,
  openVault,
  openRulesFile,
  importText,
  switchWorkspace,
  workflowOpeners,
  variableOffers,
  saveToPackageOffers,
  fileOffers,
  tokenOffers,
  children,
}) => (
  <EnvSwitcherProvider collectionContext={collectionContext}>
    <OpenSettingsProvider openSettings={openSettings}>
      <OpenServerAdminProvider openServerAdmin={openServerAdmin}>
        <OpenVaultProvider openVault={openVault}>
          <OpenRulesFileProvider openRulesFile={openRulesFile}>
            <ImportTextProvider importText={importText}>
              <SwitchWorkspaceProvider switchWorkspace={switchWorkspace}>
                <WorkflowOpenersProvider openers={workflowOpeners}>
                  <VariableOffersProvider offers={variableOffers}>
                    <SaveToPackageOffersProvider offers={saveToPackageOffers}>
                      <FileOffersProvider offers={fileOffers}>
                        <TokenOffersProvider offers={tokenOffers}>
                          <VariablePopoverProvider>{children}</VariablePopoverProvider>
                        </TokenOffersProvider>
                      </FileOffersProvider>
                    </SaveToPackageOffersProvider>
                  </VariableOffersProvider>
                </WorkflowOpenersProvider>
              </SwitchWorkspaceProvider>
            </ImportTextProvider>
          </OpenRulesFileProvider>
        </OpenVaultProvider>
      </OpenServerAdminProvider>
    </OpenSettingsProvider>
  </EnvSwitcherProvider>
);

export default WorkbenchOpenerProviders;
