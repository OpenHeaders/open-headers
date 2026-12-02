/**
 * Test fixture — what an editor needs before it offers Save: a person
 * the page knows, and a workspace the workbench shows.
 *
 * The person is the device's own, with no back end speaking for the
 * workspace: on a page that shares its host's realm such a person holds
 * every act, so Save is offered from the first frame. The record is
 * stored as well as mirrored, so the page's feed fills the mirror with
 * the same person when the first reader starts it.
 */

import { clearIdentitySnapshot, ensureSyntheticIdentity, installIdentitySnapshot } from '@openheaders/core/identity';
import { EditingScopeWorkspaceProvider } from '@openheaders/ui/workbench/hooks/EditingScopeWorkspaceContext';
import type { FC, ReactNode } from 'react';
import { installBackingStorage } from './chrome-storage-backing';

export const SHOWN_WORKSPACE = 'ws-shown';

const SEATED_AT = '2026-12-02T00:00:00.000Z';

/** Store and mirror the device's own person. Call from a `beforeEach`. */
export async function seatAPersonWhoMaySave(): Promise<void> {
  installBackingStorage();
  const record = await ensureSyntheticIdentity({ hostKind: 'browser', now: SEATED_AT });
  installIdentitySnapshot({ record, wras: [] });
}

/** Leave the page knowing no person. Call from an `afterEach`. */
export function unseatThePerson(): void {
  clearIdentitySnapshot();
}

/** The workbench showing a workspace, as it does around every editor tab. */
export const InAShownWorkspace: FC<{ children: ReactNode; workspaceId?: string }> = ({
  children,
  workspaceId = SHOWN_WORKSPACE,
}) => <EditingScopeWorkspaceProvider workspaceId={workspaceId}>{children}</EditingScopeWorkspaceProvider>;
