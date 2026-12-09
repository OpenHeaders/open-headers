/**
 * Pure helpers for seeding a Live Workflow draft from the request tree
 * ("Create Workflow…" on a collection / folder row, "From a collection"
 * on a new workflow's start). A container's `TreeNode[]` subtree is
 * walked depth-first, so seed order — and therefore step order in the
 * draft — always matches the sidebar's visual order.
 *
 * What a tree node seeds is what the step picker offers for it: an HTTP
 * or a GraphQL request a call, an MQTT request a listen where the
 * surface authors session steps. A node of any other kind seeds nothing.
 */

import { type DraftWorkflow, isCallStep, isListenStep, newDraftCapture } from '@openheaders/core/live';
import type { TreeNode } from '@openheaders/core/types';
import type { WorkflowSeedStep } from '../../types';
import { appendDraftStep } from './graph-edit';
import { withStepAction } from './step-action';

/** What the surface lets a seed become. */
export interface SeedOffers {
  /** Listen is offered: an MQTT request seeds one. */
  sessionAuthoring: boolean;
}

/** The seed a tree node gives; `null` for a node no step is made from. */
export function seedOfNode(node: TreeNode, offers: SeedOffers): WorkflowSeedStep | null {
  if (node.type === 'request') return { requestUid: node.uid, requestName: node.name, method: node.method };
  if (node.type === 'graphql-request') {
    return { requestUid: node.uid, requestName: node.name, method: 'GQL', kind: 'graphql' };
  }
  if (node.type === 'mqtt-request' && offers.sessionAuthoring) {
    return { requestUid: node.uid, requestName: node.name, method: 'MQTT', kind: 'mqtt' };
  }
  return null;
}

/**
 * Collect the seeds under `tree` in depth-first (sidebar) order. When
 * `selectedUids` is given, only requests in the set are kept — tree
 * order still decides the result order, not the selection's insertion
 * order.
 */
export function collectRequestSeeds(
  tree: readonly TreeNode[],
  offers: SeedOffers,
  selectedUids?: ReadonlySet<string>,
): WorkflowSeedStep[] {
  const seeds: WorkflowSeedStep[] = [];
  for (const node of tree) {
    if (node.type === 'folder') {
      seeds.push(...collectRequestSeeds(node.children, offers, selectedUids));
      continue;
    }
    const seed = seedOfNode(node, offers);
    if (seed !== null && (selectedUids === undefined || selectedUids.has(seed.requestUid))) seeds.push(seed);
  }
  return seeds;
}

/** A collection, or a folder of one, a workflow's steps can be made from. */
export interface SeedContainer {
  uid: string;
  name: string;
  /** 0 for a collection, 1 for a folder directly in it, and so on. */
  depth: number;
  tree: TreeNode[];
}

/**
 * The containers that hold a request a step can be made from, each
 * collection ahead of its folders, in the sidebar's order.
 */
export function seedContainersOf(
  collections: readonly { uid: string; name: string; tree: TreeNode[] }[],
  offers: SeedOffers,
): SeedContainer[] {
  const containers: SeedContainer[] = [];
  const visit = (uid: string, name: string, tree: TreeNode[], depth: number) => {
    if (collectRequestSeeds(tree, offers).length === 0) return;
    containers.push({ uid, name, depth, tree });
    for (const node of tree) if (node.type === 'folder') visit(node.uid, node.name, node.children, depth + 1);
  };
  for (const collection of collections) visit(collection.uid, collection.name, collection.tree, 0);
  return containers;
}

/**
 * The draft with one step staged for each seed, after its own steps and
 * in the seeds' order: a call on the request, or a listen on a session
 * request. `captureBody` starts each staged call with its whole response
 * captured — what a workflow made from requests opens with; a seed
 * attached to a workflow that exists stages a bare step.
 */
export function stageSeedSteps(
  draft: DraftWorkflow,
  seeds: readonly WorkflowSeedStep[],
  { captureBody }: { captureBody: boolean },
): DraftWorkflow {
  let next = draft;
  for (const seed of seeds) {
    const index = next.steps.length;
    if (seed.kind !== 'mqtt') {
      next = appendDraftStep(next, seed.requestUid).draft;
      const staged = next.steps[index];
      if (captureBody && isCallStep(staged)) {
        const steps = next.steps.slice();
        steps[index] = { ...staged, captures: [newDraftCapture('capture1', { kind: 'whole-body' })] };
        next = { ...next, steps };
      }
      continue;
    }
    next = withStepAction(appendDraftStep(next).draft, index, 'listen');
    const staged = next.steps[index];
    if (isListenStep(staged)) {
      const steps = next.steps.slice();
      steps[index] = { ...staged, sessionRequestUid: seed.requestUid };
      next = { ...next, steps };
    }
  }
  return next;
}
