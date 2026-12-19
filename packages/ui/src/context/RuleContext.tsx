/**
 * RuleContext — provides the active workspace's rules to the popup,
 * sidepanel, and workbench.html surfaces.
 *
 * The provider composes; each of its jobs is a module of `./rules/`:
 *
 *   - What it reads comes one of two ways, picked by the surface. A
 *     system surface (popup, side panel, panel) passes no override and
 *     reads the ACTIVE workspace from the host: its answers and its
 *     `rulesUpdated` / `templatesUpdated` / `workspaceChanged`
 *     broadcasts (`use-active-rules.ts`). A workbench surface passes
 *     the workspace its tab edits and reads that workspace's stored
 *     lists under `wsKeys(id).*`, composing the trees itself
 *     (`use-workspace-rules.ts`) — a diverged tab sees and writes its
 *     own workspace, whatever the active one is, and no broadcast about
 *     the active one reaches it.
 *   - The desktop connection (`use-connection.ts`).
 *   - Pause state over the rule trees and its gestures
 *     (`use-pause-gestures.ts`).
 *   - The writes (`use-local-entity-crud.ts`, `use-template-crud.ts`).
 *
 * The value handed down is one object for as long as nothing in it
 * changed, so a render of the layer above reaches no reader.
 */

import { hostStorage, UI } from '@openheaders/core/storage';
import type { Collection, CollectionTree, Rule, Template, TreeNode } from '@openheaders/core/types';
import type { PauseMarker } from '@openheaders/core/utils';
import type React from 'react';
import { createContext, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PauseTarget } from './PauseMarkersContext';
import type { RulesRead } from './rules/rules-read';
import { useActiveRules } from './rules/use-active-rules';
import { useConnection } from './rules/use-connection';
import { usePauseGestures } from './rules/use-pause-gestures';
import { useWorkspaceRules } from './rules/use-workspace-rules';
import { useLocalEntityCrud } from './use-local-entity-crud';
import { useTemplateCrud } from './use-template-crud';

// ── Context shape ─────────────────────────────────────────────────

export interface UiState {
  tableState: {
    searchText: string;
    sortMode: string;
    filteredInfo: Record<string, unknown>;
    sortedInfo: Record<string, unknown>;
  };
  [key: string]: unknown;
}

export interface RuleContextValue {
  /** All rules from the background (desktop + local). */
  rules: Rule[];
  /** Active workspace id, or `null` until the SW reply lands. */
  activeWorkspaceId: string | null;
  /** Whether the desktop app is connected via WebSocket. */
  isConnected: boolean;
  /** Whether initial state has been loaded. */
  isStatusLoaded: boolean;
  /** UI state persisted across popup open/close. */
  uiState: UiState;
  /**
   * Pause state map — every collection/folder UID that has an explicit
   * marker. 'paused' pauses the subtree; 'unpaused' is an override that
   * forces the subtree active even if an ancestor is paused. A container
   * with no marker inherits from its closest marked ancestor.
   */
  pauseMarkers: ReadonlyMap<string, PauseMarker>;
  /**
   * Uids of every node (collection / folder / rule) that is effectively
   * paused after marker resolution over the tree. Lets UI code answer
   * "is this node paused?" with a single Set lookup.
   */
  pausedUids: Set<string>;
  /**
   * Smart toggle: flips the effective pause state of a container by
   * setting the opposite marker. Idempotent for the same effective
   * outcome — pressing twice returns to the original state.
   */
  togglePause: (target: PauseTarget) => void;
  /** Remove the explicit marker on a container so it inherits from its parent. */
  clearPauseOverride: (uid: string) => void;
  /** Remove every marker strictly inside a container's subtree — power-user cleanup. */
  clearNestedPauseOverrides: (children: readonly TreeNode[]) => void;
  /** Force-refresh rules from the background. */
  refreshRules: () => void;
  /** Update persisted UI state. */
  updateUiState: (updates: Partial<UiState>) => void;
  /** Local collections (flat, without tree). */
  localCollections: Collection[];
  /** Local collection trees (with folder → rule hierarchy). */
  localCollectionTrees: CollectionTree[];
  /** Update a local rule by uid. */
  updateLocalRule: (uid: string, updates: Partial<Omit<Rule, 'uid' | 'path'>>) => Promise<boolean>;
  /** Delete a local rule by uid. */
  deleteLocalRule: (uid: string) => Promise<boolean>;
  /** Create a local collection. */
  createLocalCollection: (name: string) => Promise<Collection | null>;
  /** Rename a local collection. */
  renameLocalCollection: (uid: string, name: string) => Promise<boolean>;
  /** Delete a local collection and all its contents. */
  deleteLocalCollection: (uid: string) => Promise<boolean>;
  /** Create a folder within a collection or another folder. */
  createLocalFolder: (name: string, parentPath: string) => Promise<{ uid: string; path: string; name: string } | null>;
  /** Rename a local folder. */
  renameLocalFolder: (uid: string, name: string) => Promise<boolean>;
  /** Delete a local folder and its contents. */
  deleteLocalFolder: (uid: string) => Promise<boolean>;
  // ── Templates ─────────────────────────────────────────────────────
  /** All user-defined templates. */
  templates: Template[];
  /** Template collections (flat). */
  templateCollections: Collection[];
  /** Template collection trees (with folder → template hierarchy). */
  templateCollectionTrees: CollectionTree[];
  /** Create a template. `schemaVersion` + `version` are stamped by the store. */
  createTemplate: (
    template: Omit<Template, 'uid' | 'path' | 'schemaVersion' | 'version'>,
    collectionUid?: string,
    parentPath?: string,
  ) => Promise<Template | null>;
  /** Update a template by uid. */
  updateTemplate: (
    uid: string,
    updates: Partial<Omit<Template, 'uid' | 'path' | 'schemaVersion' | 'version'>>,
  ) => Promise<boolean>;
  /** Delete a template by uid. */
  deleteTemplate: (uid: string) => Promise<boolean>;
  /** Create a template collection. */
  createTemplateCollection: (name: string) => Promise<Collection | null>;
  /** Rename a template collection. */
  renameTemplateCollection: (uid: string, name: string) => Promise<boolean>;
  /** Delete a template collection and all its contents. */
  deleteTemplateCollection: (uid: string) => Promise<boolean>;
  /** Create a folder within a template collection. */
  createTemplateFolder: (
    name: string,
    parentPath: string,
  ) => Promise<{ uid: string; path: string; name: string } | null>;
  /** Rename a template folder. */
  renameTemplateFolder: (uid: string, name: string) => Promise<boolean>;
  /** Delete a template folder and its contents. */
  deleteTemplateFolder: (uid: string) => Promise<boolean>;
}

const defaultContextValue: RuleContextValue = {
  rules: [],
  activeWorkspaceId: null,
  isConnected: false,
  isStatusLoaded: false,
  uiState: {
    tableState: {
      searchText: '',
      sortMode: 'status',
      filteredInfo: {},
      sortedInfo: {},
    },
  },
  pauseMarkers: new Map(),
  pausedUids: new Set(),
  localCollections: [],
  localCollectionTrees: [],
  togglePause: () => {},
  clearPauseOverride: () => {},
  clearNestedPauseOverrides: () => {},
  refreshRules: () => {},
  updateUiState: () => {},
  updateLocalRule: () => Promise.resolve(false),
  deleteLocalRule: () => Promise.resolve(false),
  createLocalCollection: () => Promise.resolve(null),
  renameLocalCollection: () => Promise.resolve(false),
  deleteLocalCollection: () => Promise.resolve(false),
  createLocalFolder: () => Promise.resolve(null),
  renameLocalFolder: () => Promise.resolve(false),
  deleteLocalFolder: () => Promise.resolve(false),
  templates: [],
  templateCollections: [],
  templateCollectionTrees: [],
  createTemplate: () => Promise.resolve(null),
  updateTemplate: () => Promise.resolve(false),
  deleteTemplate: () => Promise.resolve(false),
  createTemplateCollection: () => Promise.resolve(null),
  renameTemplateCollection: () => Promise.resolve(false),
  deleteTemplateCollection: () => Promise.resolve(false),
  createTemplateFolder: () => Promise.resolve(null),
  renameTemplateFolder: () => Promise.resolve(false),
  deleteTemplateFolder: () => Promise.resolve(false),
};

export const RuleContext = createContext<RuleContextValue>(defaultContextValue);

// ── Provider ──────────────────────────────────────────────────────

interface RuleProviderProps {
  children: React.ReactNode;
  /**
   * Surface attribution carried on every emitted envelope. Used by the
   * sync engine to identify the originating renderer in awareness +
   * mutation logs.
   */
  surfaceId: string;
  /**
   * Editing-scope workspace id override (workbench surface only).
   *
   * When `undefined`, the provider follows the global oracle: bootstraps
   * `activeWorkspaceId` from `popupOpen` and re-binds on
   * `workspaceChanged` broadcasts. This is the popup / sidepanel path —
   * system-scoped surfaces always show the global default.
   *
   * When defined (workbench mounts it from `useWorkbenchEditingScopeWorkspaceId()`),
   * the provider treats the prop as authoritative for `activeWorkspaceId`,
   * skips the `workspaceChanged` subscription, and routes mutator
   * `workspaceId` writes through the prop. In per-tab mode the prop
   * follows the tab's slice binding (BC-MWPT-5 — diverged tab edits write
   * to `wsKeys(tabWorkspace).rules`, not `wsKeys(globalDefault).rules`).
   */
  activeWorkspaceIdOverride?: string | null;
}

/** A workbench write asks for no re-read: its lists arrive by their own subscriptions. */
const NO_REREAD = (): void => undefined;

export const RuleProvider: React.FC<RuleProviderProps> = ({ children, surfaceId, activeWorkspaceIdOverride }) => {
  const isOverridden = activeWorkspaceIdOverride !== undefined;

  // ── What the surface reads ────────────────────────────────────
  //
  // Both ways of reading are mounted and one of them reads: a workbench
  // surface the stored lists of the workspace it is handed, a system
  // surface the host's answers about the active one.
  const { isConnected, noteConnected, readConnection } = useConnection(isOverridden);
  const shown = useWorkspaceRules(isOverridden ? (activeWorkspaceIdOverride ?? null) : undefined);
  const active = useActiveRules(!isOverridden, noteConnected);
  const read: RulesRead = isOverridden ? shown : active;
  const { rules, localCollections, localCollectionTrees, templates, templateCollections, templateCollectionTrees } =
    read;
  const activeWorkspaceId = isOverridden ? (activeWorkspaceIdOverride ?? null) : active.activeWorkspaceId;

  // A workbench surface is loaded once it is mounted; a system surface once the host has answered.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const isStatusLoaded = isOverridden ? mounted : active.isStatusLoaded;

  // ── UI state persistence ──────────────────────────────────────

  const [uiState, setUiState] = useState<UiState>({
    tableState: { searchText: '', sortMode: 'status', filteredInfo: {}, sortedInfo: {} },
  });

  useEffect(() => {
    void hostStorage.get(UI.popupState).then((popupState) => {
      if (popupState?.uiState) {
        setUiState((prev) => ({ ...prev, ...(popupState.uiState as Partial<UiState>) }));
      }
    });
  }, []);

  useEffect(() => {
    const saveTimeout = setTimeout(() => {
      void hostStorage.get(UI.popupState).then((prev) => {
        void hostStorage.set(UI.popupState, { ...(prev ?? {}), uiState });
      });
    }, 500);
    return () => clearTimeout(saveTimeout);
  }, [uiState]);

  const updateUiState = useCallback((updates: Partial<UiState>) => {
    setUiState((prev) => ({ ...prev, ...updates }));
  }, []);

  // ── Pause ─────────────────────────────────────────────────────

  const { pauseMarkers, pausedUids, togglePause, clearPauseOverride, clearNestedPauseOverrides } = usePauseGestures(
    localCollectionTrees,
    read.treesLoaded,
  );

  // ── Writes ────────────────────────────────────────────────────
  //
  // A write reads the workspace and the folder lists as they stand when
  // it is made, through refs set at every render.

  const activeWorkspaceIdRef = useRef(activeWorkspaceId);
  activeWorkspaceIdRef.current = activeWorkspaceId;
  const foldersRef = useRef(shown.folders);
  foldersRef.current = shown.folders;
  const templateFoldersRef = useRef(shown.templateFolders);
  templateFoldersRef.current = shown.templateFolders;

  const refreshRules = isOverridden ? readConnection : active.reload;
  const rereadAfterWrite = isOverridden ? NO_REREAD : active.reload;

  const {
    updateLocalRule,
    deleteLocalRule,
    createLocalCollection,
    renameLocalCollection,
    deleteLocalCollection,
    createLocalFolder,
    renameLocalFolder,
    deleteLocalFolder,
  } = useLocalEntityCrud({
    isOverridden,
    surfaceId,
    activeWorkspaceId,
    activeWorkspaceIdRef,
    localCollections,
    foldersRef,
    refreshRules: rereadAfterWrite,
  });

  const {
    createTemplate,
    updateTemplate,
    deleteTemplate,
    createTemplateCollection,
    renameTemplateCollection,
    deleteTemplateCollection,
    createTemplateFolder,
    renameTemplateFolder,
    deleteTemplateFolder,
  } = useTemplateCrud({
    isOverridden,
    surfaceId,
    activeWorkspaceIdRef,
    templateCollections,
    templateFoldersRef,
    refreshRules: rereadAfterWrite,
  });

  // ── Render ────────────────────────────────────────────────────
  //
  // One value for as long as nothing in it changed: a render of the
  // layer above reaches no reader.

  const contextValue = useMemo<RuleContextValue>(
    () => ({
      rules,
      activeWorkspaceId,
      isConnected,
      isStatusLoaded,
      uiState,
      pauseMarkers,
      pausedUids,
      localCollections,
      localCollectionTrees,
      togglePause,
      clearPauseOverride,
      clearNestedPauseOverrides,
      refreshRules,
      updateUiState,
      updateLocalRule,
      deleteLocalRule,
      createLocalCollection,
      renameLocalCollection,
      deleteLocalCollection,
      createLocalFolder,
      renameLocalFolder,
      deleteLocalFolder,
      templates,
      templateCollections,
      templateCollectionTrees,
      createTemplate,
      updateTemplate,
      deleteTemplate,
      createTemplateCollection,
      renameTemplateCollection,
      deleteTemplateCollection,
      createTemplateFolder,
      renameTemplateFolder,
      deleteTemplateFolder,
    }),
    [
      rules,
      activeWorkspaceId,
      isConnected,
      isStatusLoaded,
      uiState,
      pauseMarkers,
      pausedUids,
      localCollections,
      localCollectionTrees,
      togglePause,
      clearPauseOverride,
      clearNestedPauseOverrides,
      refreshRules,
      updateUiState,
      updateLocalRule,
      deleteLocalRule,
      createLocalCollection,
      renameLocalCollection,
      deleteLocalCollection,
      createLocalFolder,
      renameLocalFolder,
      deleteLocalFolder,
      templates,
      templateCollections,
      templateCollectionTrees,
      createTemplate,
      updateTemplate,
      deleteTemplate,
      createTemplateCollection,
      renameTemplateCollection,
      deleteTemplateCollection,
      createTemplateFolder,
      renameTemplateFolder,
      deleteTemplateFolder,
    ],
  );

  return <RuleContext.Provider value={contextValue}>{children}</RuleContext.Provider>;
};
