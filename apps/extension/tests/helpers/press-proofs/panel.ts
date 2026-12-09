/**
 * The DevTools panel's road to a new rule: its create chain, run whole —
 * a rules collection where the workspace has none, a folder where the
 * destination names a new one, the rule, then its publish. The writer is
 * the two bodies the panel's mutator hook hands the chain.
 */

import { buildEmptyRule } from '@openheaders/core/utils';
import {
  performQuickCreateSave,
  type QuickCreateDestination,
  type QuickCreateSays,
} from '@openheaders/ui/panel/components/rule-quick-editor/use-quick-create-save';
import { applyCollectionCreate } from '@openheaders/ui/shared/sync/collection-write-client';
import { applyRuleCreate, applyRulePublish } from '@openheaders/ui/shared/sync/rule-write-client';
import type { PageOverEngine } from '../page-over-engine';
import { landed, type OtherRoad } from './proof';

const SAYS_NOTHING: QuickCreateSays = {
  noWorkspace: () => {},
  collectionNotMade: () => {},
  folderNotMade: () => {},
  ruleNotMade: () => {},
  madeAsDraft: () => {},
  made: () => {},
};

/** Run the chain as the panel does; a chain that stops short of a published rule is no proof. */
async function makeARule(page: PageOverEngine, destination: QuickCreateDestination): Promise<void> {
  const asThePanel = { workspaceId: page.workspaceId, surfaceId: 'devpanel' };
  const outcome = await performQuickCreateSave({
    buildSeed: () => buildEmptyRule('header', 'A rule'),
    destination,
    workspaceId: page.workspaceId,
    mutator: {
      createRule: (rule, parentPath) =>
        applyRuleCreate({ rule, parentPath }, { ...asThePanel, origin: 'quick-editor' }),
      publishRule: (ruleUid) => applyRulePublish(ruleUid, asThePanel),
    },
    says: SAYS_NOTHING,
  });
  if (outcome?.published !== true) throw new Error('the chain did not make and publish the rule');
}

export const PANEL_ROADS: readonly OtherRoad[] = [
  {
    road: "the DevTools panel's create where the workspace has no rules collection: a collection, a folder, the rule, its publish",
    press: 'rule.create',
    proof: async (page) => () =>
      makeARule(page, { collection: null, folderPath: null, newFolderName: 'openheaders.io' }),
  },
  {
    road: "the DevTools panel's create into a collection that is there: a folder, the rule, its publish",
    press: 'rule.create',
    proof: async (page) => {
      const { collection } = landed(await applyCollectionCreate({ name: 'Rules' }, page.writeOptions()));
      return () =>
        makeARule(page, {
          collection: { uid: collection.uid, path: collection.path },
          folderPath: null,
          newFolderName: 'openheaders.io',
        });
    },
  },
];
