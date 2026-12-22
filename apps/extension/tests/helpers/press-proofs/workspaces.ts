/**
 * The presses on a row of the workspace list: its place moved, its colour
 * and icon picked, its edit window's OK and its delete, and the choice of
 * who sees it on Administration's Access page — each through the list's
 * write client.
 * Who holds everything lists three workspaces first; the press is made on
 * the middle one, by a person who only reads the two around it.
 */

import { getIdentitySnapshot } from '@openheaders/core/identity';
import {
  applyCreateWorkspace,
  applyDeleteWorkspace,
  applyMoveWorkspace,
  applySetActiveWorkspace,
  applyUpdateWorkspace,
} from '@openheaders/ui/shared/sync/extension-workspace-write-client';
import type { PageOverEngine } from '../page-over-engine';
import { landed, type OtherRoad, type ProofSlice } from './proof';

interface ThreeListed {
  above: string;
  pressed: string;
  below: string;
}

/** The device's own place, where who is seated may make a workspace. */
function ownPlace(): string {
  const snapshot = getIdentitySnapshot();
  if (snapshot === null) throw new Error('nobody is seated');
  return snapshot.user.homeOrgId;
}

async function list(page: PageOverEngine, name: string): Promise<string> {
  return landed(await applyCreateWorkspace({ name, orgId: ownPlace() }, page.list.writeOptions())).workspace.id;
}

async function listThree(page: PageOverEngine): Promise<ThreeListed> {
  const above = await list(page, 'John Doe’s drafts');
  const pressed = await list(page, 'Billing API');
  const below = await list(page, 'Staging checks');
  page.list.pressOn(pressed);
  return { above, pressed, below };
}

export const WORKSPACE_PROOFS = {
  'workspace.move': async (page) => {
    const { above, pressed } = await listThree(page);
    return () => applyMoveWorkspace({ id: pressed, afterId: null, beforeId: above }, page.list.writeOptions());
  },
  'workspace.color-and-icon': async (page) => {
    const { pressed } = await listThree(page);
    return () =>
      applyUpdateWorkspace({ id: pressed, updates: { color: 'blue', icon: 'star' } }, page.list.writeOptions());
  },
  'workspace.edit': async (page) => {
    const { pressed } = await listThree(page);
    return () =>
      applyUpdateWorkspace(
        { id: pressed, updates: { name: 'Billing API v2', description: 'Invoices and refunds', icon: null } },
        page.list.writeOptions(),
      );
  },
  'workspace.delete': async (page) => {
    const { pressed } = await listThree(page);
    return () => applyDeleteWorkspace({ id: pressed }, page.list.writeOptions());
  },
  'workspace.visibility': async (page) => {
    const { pressed } = await listThree(page);
    return () => applyUpdateWorkspace({ id: pressed, updates: { visibility: 'internal' } }, page.list.writeOptions());
  },
} satisfies ProofSlice;

/** The delete of the workspace the host points at carries the pointer's move to a neighbour in its batch. */
export const WORKSPACE_ROADS: readonly OtherRoad[] = [
  {
    road: 'the workspace the host points at',
    press: 'workspace.delete',
    proof: async (page) => {
      const { pressed } = await listThree(page);
      landed(await applySetActiveWorkspace({ id: pressed }, page.list.writeOptions()));
      return () => applyDeleteWorkspace({ id: pressed }, page.list.writeOptions());
    },
  },
];
