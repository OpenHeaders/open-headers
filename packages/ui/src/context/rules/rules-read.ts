/**
 * What `RuleProvider` reads, whichever way its surface reads it: the
 * rule and template lists of one workspace and the trees over them.
 */

import type { Collection, CollectionTree, Rule, Template } from '@openheaders/core/types';

export interface RulesRead {
  rules: Rule[];
  localCollections: Collection[];
  localCollectionTrees: CollectionTree[];
  templates: Template[];
  templateCollections: Collection[];
  templateCollectionTrees: CollectionTree[];
  /**
   * The rule trees are those of the workspace the surface shows now —
   * not still the ones of a workspace it left, nor the empty ones of a
   * read that has not come in. What weighs the trees against another
   * record of the same workspace (the pause markers) waits for this.
   */
  treesLoaded: boolean;
}
