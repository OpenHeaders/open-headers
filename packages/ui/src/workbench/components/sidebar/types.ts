/**
 * Sidebar tree types — unified model for all sidebar items.
 *
 * Mirrors the old desktop shell at sidebar/types.ts exactly.
 * Every sidebar item is a TreeNode. The rendering layer (TreeNodeRow)
 * treats all nodes identically.
 */

import type { ItemType } from 'antd/es/menu/interface';
import type { SidebarExportEntity } from '../workspace-export/build-export-scope';

/**
 * Which management surface the Sidebar renders. Each view shows a
 * different subset of sections but shares the chrome (filter, toolbar,
 * keyboard nav, options menu).
 */
export type SidebarView = 'http-rules' | 'api-requests' | 'variables' | 'workflows';

export type NodeKind = 'group' | 'folder' | 'leaf' | 'placeholder';

export interface TreeNode {
  id: string;
  kind: NodeKind;
  label: string;
  depth: number;
  expandable: boolean;
  parentId?: string;
  /**
   * Awareness identity for the entity this node represents — drives the
   * per-field presence chip beside the inline-rename input (and any
   * future per-row awareness affordances). Populated for any node whose
   * inline-rename writes through to a real entity: leaves (rules,
   * requests, templates, workflows, environments) AND containers
   * (collections, folders) whose name is also persisted entity state.
   * Purely structural / read-only nodes — placeholders, the System
   * Templates group, the default-templates collection, vault /
   * workspace-vars singletons (no rename surface) — leave it absent.
   *
   * `entityType` strings come from `@openheaders/core/sync` (e.g.
   * `RULE_ENTITY_TYPE`, `FOLDER_ENTITY_TYPE`, …). Adding a new entity
   * type means populating this in the relevant `useXTreeNodes` hook —
   * no infrastructure changes here or in `TreeNodeRow`.
   */
  awareness?: {
    entityType: string;
    entityId: string;
  };

  // Rendering
  icon: React.ReactNode;
  badge?: React.ReactNode;
  /** The label's own colour — a file's change status in the git trees; absent = the row's. */
  labelColor?: string;
  /** The label reads struck through — a deprecated part of a spec, the editor's own treatment. */
  labelStruck?: boolean;

  // Capabilities
  canRename: boolean;
  canDelete: boolean;
  canAddChild: boolean;

  // Callbacks
  onOpen?: () => void;
  onRename?: (newName: string) => Promise<void> | void;
  onDelete?: () => void;
  /** Duplicate this leaf — enables the leaf context menu's Duplicate item. */
  onDuplicate?: () => void;
  /**
   * Copy this leaf as a runnable snippet — enables the leaf context
   * menu's "Copy as" submenu (cURL / fetch). Wired for HTTP request
   * leaves only: session-shaped siblings (gRPC / WebSocket) have no
   * one-command equivalent.
   */
  onCopyAsCurl?: () => void;
  onCopyAsFetch?: () => void;
  /**
   * Convert this HTTP request leaf into a GraphQL request — enables
   * the leaf context menu's "Convert to GraphQL request" item. Wired
   * only for HTTP request leaves whose body is the graphql body mode.
   */
  onConvertToGraphql?: () => void;
  onAddItem?: () => void;
  /**
   * Open the workspace-export modal for this leaf. Wired only for rule
   * leaves in PR 1B; PR 5 extends to every exportable entity type.
   */
  onExport?: () => void;
  /**
   * Identity of this node as an exportable entity. Present iff the node
   * carries `onExport`; "Export selected…" folds the rows of the
   * sidebar's multi-selection that carry one into a single combined
   * export across heterogeneous picks (rules, requests, collections, …).
   * Selection itself is not gated on it — see `tree-selection.ts`.
   */
  exportEntity?: SidebarExportEntity;
  /** Items shown on `+` — create affordances only (Add Rule / Add
   *  Request / Add Folder). */
  addMenuItems?: ItemType[];
  /** Items shown on `⋯` — modify affordances only (Rename, Delete,
   *  Pause toggles, etc.). Never creates. */
  actionMenuItems?: ItemType[];
  hoverActions?: Array<{ icon: React.ReactNode; tooltip: string; onClick: () => void; alwaysVisible?: boolean }>;

  // The block an open, empty container shows: one row, like every other.
  placeholderTitle?: string;
  /** The block's sentence: beside the title where the block has no button, at a hover of the block where it has. */
  placeholderMessage?: string;
  /** The buttons after the title. A button either acts
   *  directly (`onClick`) or, when the gesture has kinds to pick from,
   *  opens `menuItems` — never both, so no button silently picks a
   *  default kind on the user's behalf. */
  placeholderActions?: Array<{
    /** The short word the button reads: the row is one line. */
    label: string;
    /** What the button does, in full — said at its hover and to a screen reader. */
    title: string;
    icon: React.ReactNode;
    onClick?: () => void;
    menuItems?: ItemType[];
  }>;
}
