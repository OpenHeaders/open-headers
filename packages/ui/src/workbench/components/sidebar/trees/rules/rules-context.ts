/**
 * What a row of the Rules tree is drawn with beside its own facts: the
 * controls the person is offered, the words, the dirty dot's tone, what
 * its references are read with, and what a press does. It is the same
 * object until one of those changes,
 * so a face made from it stands while the row does.
 */

import type { TreeNode as CoreTreeNode, Rule } from '@openheaders/core/types';
import type { Translate } from '@openheaders/ui/context/LocaleContext';
import type { PauseTarget } from '@openheaders/ui/context/PauseMarkersContext';
import type { useVariableResolver } from '@openheaders/ui/shared/hooks/variables/useVariableResolver';
import type { RowOffers } from '../../../../offers/row-offers';
import type { SidebarExportEntity } from '../../../workspace-export/build-export-scope';
import type { ChildrenOf } from '../use-live-children';

/** What a row does when it is pressed. A row reaches the newest of each; none of them builds a list again. */
export interface RulesTreeActions {
  setExpandedKeys: React.Dispatch<React.SetStateAction<Set<string>>>;
  toggleExpand: (key: string) => void;
  setRenamingId: (id: string | null) => void;
  confirmDelete: (name: string, onConfirm: () => void) => void;
  handleToggleRule: (uid: string, enabled: boolean) => void;
  togglePause: (target: PauseTarget) => void;
  clearPauseOverride: (uid: string) => void;
  clearNestedPauseOverrides: (children: readonly CoreTreeNode[]) => void;
  updateLocalRule: (uid: string, patch: Partial<Rule>) => Promise<unknown> | unknown;
  createLocalFolder: (name: string, parentPath: string) => Promise<{ uid: string; path: string; name: string } | null>;
  renameLocalFolder: (uid: string, name: string) => Promise<unknown> | unknown;
  deleteLocalFolder: (uid: string) => Promise<unknown> | unknown;
  renameLocalCollection: (uid: string, name: string) => Promise<unknown> | unknown;
  deleteLocalCollection: (uid: string) => Promise<unknown> | unknown;
  onCreateRule: (type: string, context?: { collectionId: string; folderPath?: string }, templateKey?: string) => void;
  onSelectRule: (uid: string) => void;
  onDeleteRule?: (uid: string) => void;
  /**
   * Open the workspace-export modal scoped to a single sidebar entity.
   * Used by the rule leaf, the collection group, and the folder row.
   * Resolution from `(kind, uid, name)` → `ExportModalScope` lives in
   * `build-export-scope`'s `buildEntityExportScope` so the tree stays UI-only.
   */
  onExportEntity?: (entity: SidebarExportEntity) => void;
  onOpenCollectionOverview?: (uid: string, name: string, autoRename?: boolean) => void;
  onOpenFolderOverview?: (uid: string, name: string, autoRename?: boolean) => void;
  /** Open the rule-collection variables editor tab. */
  onOpenCollectionVariables?: (uid: string, name: string) => void;
}

export interface RulesFaceContext {
  /** What the person may do to a row of this tree — a row carries only the controls offered. */
  readonly offers: RowOffers['rules'];
  readonly t: Translate;
  readonly dirtyTone: string;
  /** The actions behind the door: each calls the function handed last. */
  readonly act: RulesTreeActions;
  /** A container's children as the tree stands at the press. */
  readonly childrenOf: ChildrenOf;
  /** The workspace's rule collections: a rule's references are read against the one it lives in. */
  readonly collections: readonly { uid: string; path: string }[];
  readonly resolver: ReturnType<typeof useVariableResolver>;
}
