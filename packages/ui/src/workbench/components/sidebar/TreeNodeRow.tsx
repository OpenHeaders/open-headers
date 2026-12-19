/**
 * TreeNodeRow — generic sidebar tree row component.
 *
 * Mirrors the old desktop shell at sidebar/TreeNodeRow.tsx exactly.
 * Renders any TreeNode uniformly: caret, icon, label (or rename input),
 * badge, hover actions (+ / ... menus), context menu.
 */

import {
  CaretRightOutlined,
  CopyOutlined,
  DeleteOutlined,
  EditOutlined,
  EllipsisOutlined,
  ExportOutlined,
  MoreOutlined,
  PlusOutlined,
  SwapOutlined,
} from '@ant-design/icons';
import { Dropdown, Tooltip, theme } from 'antd';
import type React from 'react';
import { Fragment, useEffect, useRef, useState } from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { EntityField } from '@openheaders/ui/shared/awareness';
import { highlightLabel } from './search-highlight';
import { rowGuideOffsets, rowPaddingLeft } from './tree-geometry';
import type { TreeNode } from './types';

interface TreeNodeRowProps {
  node: TreeNode;
  isSelected: boolean;
  isFocused: boolean;
  isRenaming: boolean;
  isExpanded?: boolean;
  /** True when this row is part of the sidebar's multi-selection. */
  isMultiSelected?: boolean;
  /** Speed-search (search mode) — matching label runs get the
   *  warning-tinted hit span. Empty/absent outside search. */
  highlightQuery?: string;
  /** True when this row is the speed-search's active match. */
  isSearchActive?: boolean;
  /** Ahead of the icon, after the caret slot — the Commit tree's checkbox. */
  leading?: React.ReactNode;
  onClick: (e: React.MouseEvent) => void;
  onDoubleClick: () => void;
  onStartRename: () => void;
  /** One of the row's menus, by its name, opened or closed — for a host that must keep the row while a menu is open. */
  onMenuOpenChange?: (menu: string, open: boolean) => void;
}

function InlineRenameInput({
  value,
  onCommit,
  onCancel,
}: {
  value: string;
  onCommit: (n: string) => void;
  onCancel: () => void;
}) {
  const [text, setText] = useState(value);
  const inputRef = useRef<HTMLInputElement>(null);
  const committedRef = useRef(false);

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  const commit = () => {
    if (committedRef.current) return; // prevent double-fire from Enter then blur
    committedRef.current = true;
    const t = text.trim();
    if (t && t !== value) onCommit(t);
    onCancel(); // always exit rename mode after commit
  };

  const cancel = () => {
    if (committedRef.current) return;
    committedRef.current = true;
    onCancel();
  };

  return (
    <input
      ref={inputRef}
      className="rules-sidebar-rename-input"
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        // Only handle the commit / cancel keys; let everything else
        // (arrows, Backspace, Home/End, …) flow natively for normal
        // input editing. We deliberately do NOT call `stopPropagation`
        // here — the workbench keyboard architecture is window-level
        // (the page's keymap, `shared/keyboard`). React's
        // `stopPropagation` cascades into `nativeEvent.stopPropagation`
        // which would prevent Cmd+K, Cmd+S, and every other workspace
        // shortcut from reaching it while the rename input has
        // focus. The sidebar's tree-nav handler is gated separately
        // by an `isInputElement(target)` check that skips when the
        // event target is THIS input — see Sidebar.tsx `handleKeyDown`.
        if (e.key === 'Enter') commit();
        else if (e.key === 'Escape') cancel();
      }}
      onClick={(e) => e.stopPropagation()}
    />
  );
}

/** A click that landed on a row's caret slot — for a host that takes the row's clicks itself. */
export const isRowCaretClick = (event: React.MouseEvent): boolean =>
  event.target instanceof Element && event.target.closest('.rules-sidebar-item-caret') !== null;

export function TreeNodeRow({
  node,
  isSelected,
  isFocused,
  isRenaming,
  isExpanded,
  isMultiSelected,
  highlightQuery,
  isSearchActive,
  leading,
  onClick,
  onDoubleClick,
  onStartRename,
  onMenuOpenChange,
}: TreeNodeRowProps) {
  const { token } = theme.useToken();
  const t = useT();
  const menuOf = (menu: string) => onMenuOpenChange && ((open: boolean) => onMenuOpenChange(menu, open));

  // An open, empty container says so in a block on whole rows of its list: its title, its sentence, what may be added.
  if (node.kind === 'placeholder') {
    const paddingLeft = rowPaddingLeft(node.depth);
    const actions = node.placeholderActions ?? [];
    return (
      <div
        className="rules-sidebar-placeholder"
        data-item-id={node.id}
        style={{ paddingLeft, color: token.colorTextTertiary }}
      >
        {rowGuideOffsets(node.depth).map((left) => (
          <span key={left} className="rules-sidebar-item-guide" style={{ left }} aria-hidden />
        ))}
        <span className="rules-sidebar-placeholder-title" style={{ color: token.colorTextSecondary }}>
          {node.placeholderTitle}
        </span>
        {node.placeholderMessage && (
          <span className="rules-sidebar-placeholder-message" title={node.placeholderMessage}>
            {node.placeholderMessage}
          </span>
        )}
        {actions.length > 0 && (
          <div className="rules-sidebar-placeholder-actions">
            {actions.map((action) => {
              const button = (
                <button
                  type="button"
                  className="rules-sidebar-create-btn rules-sidebar-create-btn--block"
                  style={{ color: token.colorText }}
                  title={action.label}
                  onClick={(e) => {
                    e.stopPropagation();
                    action.onClick?.();
                  }}
                >
                  {action.icon}
                  <span className="rules-sidebar-create-btn-label">{action.label}</span>
                </button>
              );
              // A button with kinds to pick from opens its menu instead of
              // acting — the same choice the container's `+` offers, so the
              // empty block isn't the one surface that decides for you.
              return action.menuItems ? (
                <Dropdown
                  key={action.label}
                  menu={{ items: action.menuItems }}
                  trigger={['click']}
                  onOpenChange={menuOf(`block ${action.label}`)}
                >
                  {button}
                </Dropdown>
              ) : (
                <Fragment key={action.label}>{button}</Fragment>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  const className = [
    'rules-sidebar-item',
    isSelected ? 'selected' : '',
    isFocused ? 'focused' : '',
    isMultiSelected ? 'multi-selected' : '',
    isSearchActive ? 'search-active' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const paddingLeft = rowPaddingLeft(node.depth);

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: sidebar tree row — keyboard nav happens at the parent container level
    // biome-ignore lint/a11y/useKeyWithClickEvents: sidebar tree row — keyboard nav happens at the parent container level
    <div
      className={className}
      data-item-id={node.id}
      style={{ color: token.colorText, paddingLeft }}
      onClick={(e) => {
        // The ⋯ dropdown overlay is PORTALED but React bubbles its
        // events through the owner tree — a menu-item click is not a
        // row click. Only real DOM descendants count (a session row's
        // open would otherwise fire on every menu verb).
        if (!e.currentTarget.contains(e.target as Node)) return;
        if (!isRenaming) onClick(e);
      }}
      onDoubleClick={(e) => {
        if (!e.currentTarget.contains(e.target as Node)) return;
        if (!isRenaming) onDoubleClick();
      }}
    >
      {/* Indent guides — one per ancestor level, revealed on tree hover. */}
      {rowGuideOffsets(node.depth).map((left) => (
        <span key={left} className="rules-sidebar-item-guide" style={{ left }} aria-hidden />
      ))}
      <span className="rules-sidebar-item-caret">
        {node.expandable && (
          <CaretRightOutlined
            style={{
              color: token.colorTextTertiary,
              fontSize: 10,
              transition: 'transform 0.2s',
              transform: isExpanded ? 'rotate(90deg)' : 'rotate(0deg)',
            }}
          />
        )}
      </span>

      {leading}

      {node.icon}

      {/* Label or rename input. The rename input is wrapped in
          `<EntityField path="name">` when the node carries an
          `awareness` payload — focusing the input publishes presence
          on the entity's `name` field, so peers see this user's chip
          beside the rule (or other entity) name in their breadcrumb,
          editor headers, and other surfaces consuming the same path. */}
      {isRenaming && node.onRename ? (
        node.awareness ? (
          <EntityField
            entityType={node.awareness.entityType}
            entityId={node.awareness.entityId}
            path="name"
          >
            <InlineRenameInput
              value={node.label}
              onCommit={(name) => node.onRename!(name)}
              onCancel={() => onStartRename()}
            />
          </EntityField>
        ) : (
          <InlineRenameInput
            value={node.label}
            onCommit={(name) => node.onRename!(name)}
            onCancel={() => onStartRename()}
          />
        )
      ) : (
        <>
          <span
            className="rules-sidebar-item-label"
            style={{
              ...(node.labelColor ? { color: node.labelColor } : {}),
              ...(node.labelStruck ? { textDecoration: 'line-through', opacity: 0.7 } : {}),
            }}
          >
            {highlightQuery ? highlightLabel(node.label, highlightQuery) : node.label}
          </span>

          {/* Badge */}
          {node.badge}

          {/* Hover actions for container nodes (collection / folder):
              `+` opens addMenuItems (create-only), `⋯` opens actionMenuItems
              (modify-only). Falls back to a built Rename/Delete menu when
              no explicit actionMenuItems were provided by the tree builder. */}
          {node.canAddChild && (
            <div className="rules-sidebar-collection-actions">
              {node.addMenuItems && node.addMenuItems.length > 0 && (
                <Dropdown
                  menu={{ items: node.addMenuItems }}
                  trigger={['click']}
                  placement="bottomRight"
                  onOpenChange={menuOf('add')}
                >
                  <PlusOutlined className="rules-sidebar-action-icon" onClick={(e) => e.stopPropagation()} />
                </Dropdown>
              )}
              {node.actionMenuItems && node.actionMenuItems.length > 0 ? (
                <Dropdown
                  menu={{ items: node.actionMenuItems }}
                  trigger={['click']}
                  placement="bottomRight"
                  onOpenChange={menuOf('actions')}
                >
                  <EllipsisOutlined className="rules-sidebar-action-icon" onClick={(e) => e.stopPropagation()} />
                </Dropdown>
              ) : node.canRename || node.canDelete ? (
                <Dropdown
                  menu={{
                    items: [
                      ...(node.canRename
                        ? [
                            {
                              key: 'rename',
                              icon: <EditOutlined />,
                              label: t('workbench.sidebar.menu.rename'),
                              onClick: () => onStartRename(),
                            },
                          ]
                        : []),
                      ...(node.canDelete
                        ? [
                            {
                              key: 'delete',
                              icon: <DeleteOutlined />,
                              label: t('workbench.sidebar.menu.delete'),
                              danger: true,
                              onClick: () => node.onDelete?.(),
                            },
                          ]
                        : []),
                    ],
                  }}
                  trigger={['click']}
                  placement="bottomRight"
                  onOpenChange={menuOf('actions')}
                >
                  <EllipsisOutlined className="rules-sidebar-action-icon" onClick={(e) => e.stopPropagation()} />
                </Dropdown>
              ) : null}
            </div>
          )}

          {/* Hover actions for leaf nodes (enable/disable, set active, etc.) */}
          {!node.canAddChild &&
            node.hoverActions?.map((action, i) => (
              <Tooltip key={i} title={action.tooltip} placement="top">
                {/* biome-ignore lint/a11y/noStaticElementInteractions: hover-only icon; keyboard path is the row itself */}
                {/* biome-ignore lint/a11y/useKeyWithClickEvents: hover-only icon; keyboard path is the row itself */}
                <span
                  className="rules-sidebar-item-hover-action"
                  style={action.alwaysVisible ? { opacity: 1 } : undefined}
                  onClick={(e) => {
                    e.stopPropagation();
                    action.onClick();
                  }}
                >
                  {action.icon}
                </span>
              </Tooltip>
            ))}

          {/* Context menu for leaf nodes. A leaf with explicit
              `actionMenuItems` renders those instead of the built
              Rename/Duplicate/Delete list — entity kinds whose verbs
              differ (archived sessions' Move-to-folder) supply their
              own items without forking the row. */}
          {!node.canAddChild && node.actionMenuItems && node.actionMenuItems.length > 0 && (
            <Dropdown
              menu={{ items: node.actionMenuItems }}
              trigger={['click']}
              placement="bottomRight"
              onOpenChange={menuOf('actions')}
            >
              <MoreOutlined className="rules-sidebar-item-menu" onClick={(e) => e.stopPropagation()} />
            </Dropdown>
          )}
          {!node.canAddChild &&
            !(node.actionMenuItems && node.actionMenuItems.length > 0) &&
            (node.canRename || node.canDelete || node.onExport) && (
            <Dropdown
              menu={{
                items: [
                  ...(node.canRename
                    ? [
                        {
                          key: 'rename',
                          icon: <EditOutlined />,
                          label: t('workbench.sidebar.menu.rename'),
                          onClick: () => onStartRename(),
                        },
                      ]
                    : []),
                  {
                    key: 'duplicate',
                    icon: <CopyOutlined />,
                    label: t('workbench.sidebar.menu.duplicate'),
                    disabled: !node.onDuplicate,
                    onClick: () => node.onDuplicate?.(),
                  },
                  ...(node.onCopyAsCurl || node.onCopyAsFetch
                    ? [
                        {
                          key: 'copy-as',
                          icon: <CopyOutlined />,
                          label: t('workbench.sidebar.menu.copyAs'),
                          children: [
                            ...(node.onCopyAsCurl
                              ? [
                                  {
                                    key: 'copy-as-curl',
                                    label: t('workbench.sidebar.menu.copyAsCurl'),
                                    onClick: () => node.onCopyAsCurl?.(),
                                  },
                                ]
                              : []),
                            ...(node.onCopyAsFetch
                              ? [
                                  {
                                    key: 'copy-as-fetch',
                                    label: t('workbench.sidebar.menu.copyAsFetch'),
                                    onClick: () => node.onCopyAsFetch?.(),
                                  },
                                ]
                              : []),
                          ],
                        },
                      ]
                    : []),
                  ...(node.onConvertToGraphql
                    ? [
                        {
                          key: 'convert-to-graphql',
                          icon: <SwapOutlined />,
                          label: t('workbench.sidebar.menu.convertToGraphql'),
                          onClick: () => node.onConvertToGraphql?.(),
                        },
                      ]
                    : []),
                  ...(node.onExport
                    ? [
                        {
                          key: 'export',
                          icon: <ExportOutlined />,
                          label: t('workbench.sidebar.menu.export'),
                          onClick: () => node.onExport?.(),
                        },
                      ]
                    : []),
                  ...(node.canDelete
                    ? [
                        { type: 'divider' as const, key: 'div' },
                        {
                          key: 'delete',
                          icon: <DeleteOutlined />,
                          label: t('workbench.sidebar.menu.delete'),
                          danger: true,
                          onClick: () => node.onDelete?.(),
                        },
                      ]
                    : []),
                ],
              }}
              trigger={['click']}
              placement="bottomRight"
              onOpenChange={menuOf('actions')}
            >
              <MoreOutlined className="rules-sidebar-item-menu" onClick={(e) => e.stopPropagation()} />
            </Dropdown>
          )}
        </>
      )}
    </div>
  );
}
