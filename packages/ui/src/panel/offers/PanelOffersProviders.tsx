/**
 * PanelOffersProviders — the DevTools panel's one read of what the
 * person may write on the active workspace, and the answers worked out
 * from it handed to everything below: the toolbar's two lists, a rule's
 * window, the card on a `{{reference}}`, and the Files rows of the
 * panel's Settings.
 *
 * The cards and the Files rows are the workbench's own and read the
 * workbench's own answers, so each behaves here as it does there. It
 * stands above the cards' host, which draws a card from its own place in
 * the tree.
 */

import { useHeldActs } from '@openheaders/ui/shared/permissions/useHeldActs';
import { FileOffersProvider } from '@openheaders/ui/workbench/offers/FileOffersContext';
import { fileOffersOf } from '@openheaders/ui/workbench/offers/file-offers';
import { VariableOffersProvider } from '@openheaders/ui/workbench/offers/VariableOffersContext';
import { variableOffersOf } from '@openheaders/ui/workbench/offers/variable-offers';
import type React from 'react';
import { useMemo } from 'react';
import { PanelOffersProvider } from './PanelOffersContext';
import { panelOffersOf } from './panel-offers';

export const PanelOffersProviders: React.FC<{
  /** The workspace the panel shows: the active one. */
  workspaceId: string | null;
  children: React.ReactNode;
}> = ({ workspaceId, children }) => {
  const heldActs = useHeldActs(workspaceId);
  const panelOffers = useMemo(() => panelOffersOf(heldActs), [heldActs]);
  const variableOffers = useMemo(() => variableOffersOf(heldActs), [heldActs]);
  const fileOffers = useMemo(() => fileOffersOf(heldActs), [heldActs]);
  return (
    <PanelOffersProvider offers={panelOffers}>
      <VariableOffersProvider offers={variableOffers}>
        <FileOffersProvider offers={fileOffers}>{children}</FileOffersProvider>
      </VariableOffersProvider>
    </PanelOffersProvider>
  );
};
