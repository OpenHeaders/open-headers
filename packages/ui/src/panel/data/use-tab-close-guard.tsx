/**
 * useTabCloseGuard — dirty-close confirmation for the panel's editor
 * tabs, mirroring the workspace tab bar's lifecycle: a dirty tab (a
 * storage document with an unsaved draft) prompts
 * Save / Don't save / Cancel before closing; batch closes confirm each
 * dirty tab in turn and abort on Cancel. Clean tabs close straight
 * through. "Save changes" routes through the save action the editor
 * body registered — a failed save keeps the tab open with its inline
 * failure note showing.
 *
 * A request's copy is never saved: what it holds was typed and not sent.
 * Its question says that, and offers to close the tab or to keep it.
 */

import { App as AntApp, Button } from 'antd';
import type React from 'react';
import { useCallback, useMemo } from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { findLeaf } from './editor-groups';
import type { InspectorTab } from './inspector-tab';
import { tabIsDirty, tabPillLabel } from './inspector-tab';
import type { UseInspectorEditorGroupsApi } from './use-inspector-editor-groups';

export type TabSaveRefMap = Map<string, () => Promise<boolean>>;

export interface TabCloseGuardApi {
  closeTab: (tabId: string) => void;
  closeOtherTabs: (tabId: string) => void;
  closeAllTabs: () => void;
  closeTabsToLeft: (tabId: string) => void;
  closeTabsToRight: (tabId: string) => void;
}

export function useTabCloseGuard(
  groups: UseInspectorEditorGroupsApi,
  saveRefs: React.RefObject<TabSaveRefMap>,
): TabCloseGuardApi {
  const { modal } = AntApp.useApp();
  const t = useT();

  // Save is offered only while the editor body's save action is
  // registered; a tab whose editor crashed (the containment fallback
  // in its place) dropped it, so the prompt guards the draft with
  // Don't save / Cancel alone.
  const confirmUnsaved = useCallback(
    (tab: InspectorTab): Promise<'discard' | 'save' | 'cancel'> => {
      const canSave = saveRefs.current?.has(tab.id) === true;
      const unsent = tab.kind === 'request-edit';
      return new Promise((resolve) => {
        const instance = modal.confirm({
          title: (
            <span style={{ fontSize: 13, fontWeight: 600 }}>
              {t(
                unsent
                  ? 'panel.inspector.tabBar.closeGuard.unsentTitle'
                  : 'panel.inspector.tabBar.closeGuard.unsavedTitle',
              )}
            </span>
          ),
          width: 380,
          content: (
            <p style={{ fontSize: 12, margin: '4px 0 0', lineHeight: 1.5 }}>
              <strong>{tabPillLabel(tab)}</strong>{' '}
              {t(
                unsent
                  ? 'panel.inspector.tabBar.closeGuard.unsentBody'
                  : 'panel.inspector.tabBar.closeGuard.unsavedBody',
              )}
            </p>
          ),
          icon: null,
          closable: true,
          onCancel: () => {
            instance.destroy();
            resolve('cancel');
          },
          footer: (
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, padding: '12px 0 4px' }}>
              <Button
                size="small"
                onClick={() => {
                  instance.destroy();
                  resolve('discard');
                }}
              >
                {t(unsent ? 'panel.inspector.tabBar.closeTab' : 'panel.inspector.tabBar.closeGuard.dontSave')}
              </Button>
              <Button
                size="small"
                onClick={() => {
                  instance.destroy();
                  resolve('cancel');
                }}
              >
                {t('panel.inspector.tabBar.closeGuard.cancel')}
              </Button>
              {canSave && (
                <Button
                  size="small"
                  danger
                  type="primary"
                  onClick={() => {
                    instance.destroy();
                    resolve('save');
                  }}
                >
                  {t('panel.inspector.tabBar.closeGuard.save')}
                </Button>
              )}
            </div>
          ),
        });
      });
    },
    [modal, t, saveRefs],
  );

  // One tab through the guard; resolves whether it actually closed.
  const guardAndClose = useCallback(
    async (tab: InspectorTab): Promise<boolean> => {
      if (!tabIsDirty(tab)) {
        groups.closeTab(tab.id);
        return true;
      }
      const result = await confirmUnsaved(tab);
      if (result === 'cancel') return false;
      if (result === 'save') {
        const save = saveRefs.current?.get(tab.id);
        const ok = save ? await save() : false;
        if (!ok) {
          // Keep the tab open and in view — its inline note says why.
          groups.switchTab(tab.id);
          return false;
        }
      }
      groups.closeTab(tab.id);
      return true;
    },
    [groups, confirmUnsaved, saveRefs],
  );

  const closeMany = useCallback(
    async (tabs: InspectorTab[]) => {
      // Clean tabs close immediately; dirty ones confirm one by one and
      // a Cancel (or failed save) aborts the rest — workspace parity.
      for (const tab of tabs.filter((t) => !tabIsDirty(t))) groups.closeTab(tab.id);
      for (const tab of tabs.filter(tabIsDirty)) {
        if (!(await guardAndClose(tab))) return;
      }
    },
    [groups, guardAndClose],
  );

  const leafTabsOf = useCallback(
    (tabId: string): InspectorTab[] => {
      const leafId = groups.findTabLeafId(tabId);
      const leaf = leafId ? findLeaf(groups.root, leafId) : null;
      return leaf ? [...leaf.tabs] : [];
    },
    [groups],
  );

  const closeTab = useCallback(
    (tabId: string) => {
      const tab = groups.allTabs.find((t) => t.id === tabId);
      if (tab) void guardAndClose(tab);
    },
    [groups, guardAndClose],
  );

  const closeOtherTabs = useCallback(
    (tabId: string) => {
      void closeMany(leafTabsOf(tabId).filter((t) => t.id !== tabId));
    },
    [closeMany, leafTabsOf],
  );

  const closeAllTabs = useCallback(() => {
    void closeMany([...groups.focusedLeaf.tabs]);
  }, [closeMany, groups]);

  const closeTabsToLeft = useCallback(
    (tabId: string) => {
      const tabs = leafTabsOf(tabId);
      const idx = tabs.findIndex((t) => t.id === tabId);
      if (idx > 0) void closeMany(tabs.slice(0, idx));
    },
    [closeMany, leafTabsOf],
  );

  const closeTabsToRight = useCallback(
    (tabId: string) => {
      const tabs = leafTabsOf(tabId);
      const idx = tabs.findIndex((t) => t.id === tabId);
      if (idx !== -1 && idx < tabs.length - 1) void closeMany(tabs.slice(idx + 1));
    },
    [closeMany, leafTabsOf],
  );

  // Identity-stable API object — consumers key render callbacks and effects
  // on it, so a fresh literal per render would cascade re-renders.
  return useMemo(
    () => ({ closeTab, closeOtherTabs, closeAllTabs, closeTabsToLeft, closeTabsToRight }),
    [closeTab, closeOtherTabs, closeAllTabs, closeTabsToLeft, closeTabsToRight],
  );
}
