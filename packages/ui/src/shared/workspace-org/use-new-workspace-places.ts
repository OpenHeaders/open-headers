/**
 * useNewWorkspacePlaces — where a new workspace can be made, for every
 * surface that offers one a place: the places themselves, and the one a
 * new workspace lands in unless the person picks another. A place is
 * offered only where its server lets the person make a workspace.
 */

import { type OrgDescriptor, orgCatalogue } from '@openheaders/core/identity';
import { useMemo } from 'react';
import { useIdentitySnapshot } from '../hooks/useIdentitySnapshot';
import { useOrgBindingPrefs } from '../hooks/useOrgBindingPrefs';
import { useHeldServerActs } from '../permissions/useHeldServerActs';
import { defaultPlaceForANewWorkspace, placesForANewWorkspace, resolveNewWorkspaceOrgId } from './org-choice';

export interface NewWorkspacePlaces {
  /** The Orgs a new workspace can be made in, in the catalogue's order. */
  readonly places: OrgDescriptor[];
  /** The place a new workspace lands in by default; `null` where no place takes one. */
  readonly defaultOrgId: string | null;
  /** Whether the person's stored preference has been read; until then the default is that of no preference. */
  readonly isReady: boolean;
}

export function useNewWorkspacePlaces(): NewWorkspacePlaces {
  const snapshot = useIdentitySnapshot();
  const held = useHeldServerActs();
  const { prefs, isReady } = useOrgBindingPrefs();
  return useMemo(() => {
    const places = placesForANewWorkspace(orgCatalogue(snapshot), held);
    const resolved = resolveNewWorkspaceOrgId(snapshot, prefs.defaultNewWorkspaceOrgId);
    return { places, defaultOrgId: defaultPlaceForANewWorkspace(places, resolved), isReady };
  }, [snapshot, held, prefs.defaultNewWorkspaceOrgId, isReady]);
}
