/**
 * useTabLifecycle — dirty-close confirmation and batch close orchestration.
 *
 * Port of desktop's useTabLifecycle.tsx adapted for extension types.
 * Shows a "Save changes?" modal with three options:
 *   "Don't save" (discard) / "Cancel" / "Save changes" (red)
 */

import type { Rule } from '@openheaders/core/types';
import { isRuleDraft } from '@openheaders/core/utils';
import { App as AntApp, Button } from 'antd';
import { useCallback } from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { applyRuleDelete } from '@openheaders/ui/shared/sync/rule-write-client';
import { isCreateDraftMode } from '../components/tabbar/tab-format';
import type { WorkbenchTab } from '../types';

interface UseTabLifecycleOptions {
  /** All tabs across every editor group. Used for "find by id" lookups. */
  allTabs: WorkbenchTab[];
  /** Live rules — used to detect tabs whose rule is still in draft
   *  (unpublished) state, which need the discard-or-keep prompt
   *  rather than the legacy "save changes?" prompt. */
  rules: Rule[];
  /** Active workspace id — required for `applyRuleDelete` on Discard. */
  workspaceId: string | null;
  /** Whether the person may delete a rule — a draft rule's Discard is
   *  that delete. Without it the tab closes as a saved rule's does. */
  mayDiscardDraftRule: boolean;
  /** Returns the tabs in the same leaf as the anchor tab — batch close
   *  operations scope to the anchor's editor group. */
  getLeafTabs: (anchorTabId: string) => WorkbenchTab[];
  /** Returns the tabs of the currently-focused leaf. Used by Close All
   *  and Close Unmodified when no anchor is supplied. */
  getFocusedLeafTabs: () => WorkbenchTab[];
  closeTab: (tabId: string, force?: boolean) => void;
  switchTab: (tabId: string) => void;
  saveRefMap: React.MutableRefObject<Map<string, () => void>>;
}

/**
 * Returns the unpublished rule whose tab the user is about to close,
 * or `null` if the tab isn't a draft-rule edit. Centralized so both
 * the single-close and batch-close paths agree on what counts as
 * "still drafting."
 */
function tabDraftRule(tab: WorkbenchTab, rules: Rule[]): Rule | null {
  if (tab.mode !== 'edit' || !tab.ruleUid) return null;
  const rule = rules.find((r) => r.uid === tab.ruleUid);
  return rule && isRuleDraft(rule) ? rule : null;
}

export function useTabLifecycle({
  allTabs,
  rules,
  workspaceId,
  mayDiscardDraftRule,
  getLeafTabs,
  getFocusedLeafTabs,
  closeTab,
  switchTab,
  saveRefMap,
}: UseTabLifecycleOptions) {
  // `App.useApp()` yields theme-aware imperative APIs. The global
  // `Modal.confirm(...)` static method mounts outside the React tree
  // and therefore never sees the ConfigProvider theme — in dark mode
  // that leaves you with a white modal over a dark UI. Using the
  // instance from the surrounding <App> wrapper fixes both colors and
  // component tokens inside the dialog.
  const { modal } = AntApp.useApp();
  const t = useT();

  // The draft rule a close would ask about — none for who may not
  // delete a rule: the prompt's Discard is not theirs to press.
  const discardableDraftRule = useCallback(
    (tab: WorkbenchTab): Rule | null => (mayDiscardDraftRule ? tabDraftRule(tab, rules) : null),
    [mayDiscardDraftRule, rules],
  );

  // ── Confirmation modal ──────────────────────────────────────────

  // Save is offered only while the tab's editor has a save function
  // registered. A tab with none — its editor crashed (the containment
  // boundary shows the fallback), or the person may not save into the
  // workspace — still has its draft guarded, in words of its own: the
  // prompt asks whether to close, and never names a Save it cannot offer.
  const confirmUnsaved = useCallback(
    (tab: { id: string; label: string }): Promise<'discard' | 'save' | 'cancel'> => {
      const canSave = saveRefMap.current.has(tab.id);
      return new Promise((resolve) => {
        const instance = modal.confirm({
          title: (
            <span style={{ fontSize: 13, fontWeight: 600 }}>
              {t(canSave ? 'workbench.tabbar.closeGuard.unsavedTitle' : 'workbench.tabbar.closeGuard.noSaveTitle')}
            </span>
          ),
          width: 380,
          content: (
            <p style={{ fontSize: 12, margin: '4px 0 0', lineHeight: 1.5 }}>
              <strong>{tab.label}</strong>{' '}
              {t(canSave ? 'workbench.tabbar.closeGuard.unsavedBody' : 'workbench.tabbar.closeGuard.noSaveBody')}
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
                {t(canSave ? 'workbench.tabbar.closeGuard.dontSave' : 'workbench.tabbar.closeGuard.closeTab')}
              </Button>
              <Button
                size="small"
                onClick={() => {
                  instance.destroy();
                  resolve('cancel');
                }}
              >
                {t('workbench.tabbar.closeGuard.cancel')}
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
                  {t('workbench.tabbar.closeGuard.save')}
                </Button>
              )}
            </div>
          ),
        });
      });
    },
    [modal, t, saveRefMap],
  );

  // Draft-rule discard prompt. The rule lives in storage from the
  // moment of `+ New Rule`, so closing its tab raises the question
  // "do you want to keep this draft for later, or throw it away?"
  // Distinct from the legacy "save changes?" because there's nothing
  // to save — the gesture is publish-or-toss, not commit-or-revert.
  const confirmDiscardDraft = useCallback(
    (tab: { id: string; label: string }): Promise<'discard' | 'keep' | 'cancel'> => {
      return new Promise((resolve) => {
        const instance = modal.confirm({
          title: <span style={{ fontSize: 13, fontWeight: 600 }}>{t('workbench.tabbar.closeGuard.draftTitle')}</span>,
          width: 380,
          content: (
            <p style={{ fontSize: 12, margin: '4px 0 0', lineHeight: 1.5 }}>
              <strong>{tab.label}</strong> {t('workbench.tabbar.closeGuard.draftBody')}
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
                danger
                onClick={() => {
                  instance.destroy();
                  resolve('discard');
                }}
              >
                {t('workbench.tabbar.closeGuard.discard')}
              </Button>
              <Button
                size="small"
                onClick={() => {
                  instance.destroy();
                  resolve('cancel');
                }}
              >
                {t('workbench.tabbar.closeGuard.cancel')}
              </Button>
              <Button
                size="small"
                type="primary"
                onClick={() => {
                  instance.destroy();
                  resolve('keep');
                }}
              >
                {t('workbench.tabbar.closeGuard.keep')}
              </Button>
            </div>
          ),
        });
      });
    },
    [modal, t],
  );

  // ── Single tab close with confirmation ──────────────────────────

  const handleCloseTab = useCallback(
    async (tabId: string) => {
      const tab = allTabs.find((t) => t.id === tabId);
      if (!tab) return;

      // Draft (unpublished) rule tab — discard / keep / cancel.
      // Takes precedence over the dirty-form prompt because the
      // publication-gate question subsumes the form-edit question:
      // discarding deletes the rule outright, so any pending form
      // edits are moot.
      const draftRule = discardableDraftRule(tab);
      if (draftRule && workspaceId) {
        const result = await confirmDiscardDraft(tab);
        if (result === 'cancel') return;
        if (result === 'discard') {
          void applyRuleDelete(draftRule.uid, { workspaceId, surfaceId: 'workbench' });
        }
        closeTab(tabId, true);
        return;
      }

      // Clean tab — close directly. A saved thing unchanged, or a new
      // (*-create) tab nobody typed in: its editor says so.
      if (!tab.dirty) {
        closeTab(tabId, true);
        return;
      }

      // Scratch (*-create) tab that holds work — closing discards
      // unpersisted form values; saving routes through the where-to-save
      // modal which transitions the tab to *-edit on success.
      if (isCreateDraftMode(tab)) {
        const result = await confirmUnsaved(tab);
        if (result === 'save') {
          switchTab(tabId);
          setTimeout(() => saveRefMap.current.get(tabId)?.(), 50);
          return; // don't close — save flow will transition the tab
        }
        if (result === 'cancel') return;
        closeTab(tabId, true);
        return;
      }

      // Dirty tab — confirm
      const result = await confirmUnsaved(tab);
      if (result === 'save') {
        saveRefMap.current.get(tabId)?.();
        // Close after saving (save sets dirty=false, then we force close)
        setTimeout(() => closeTab(tabId, true), 100);
        return;
      }
      if (result === 'cancel') return;
      closeTab(tabId, true); // discard
    },
    [allTabs, discardableDraftRule, workspaceId, closeTab, switchTab, saveRefMap, confirmUnsaved, confirmDiscardDraft],
  );

  // ── Batch close with sequential confirmation ────────────────────

  const handleBatchClose = useCallback(
    async (tabIds: string[]) => {
      // Separate clean / dirty / draft. Draft tabs go through the
      // discard-or-keep flow rather than save-or-discard.
      const clean: string[] = [];
      const dirty: string[] = [];
      const draft: string[] = [];

      for (const id of tabIds) {
        const tab = allTabs.find((t) => t.id === id);
        if (!tab) continue;
        if (discardableDraftRule(tab)) draft.push(id);
        else if (tab.dirty) dirty.push(id);
        else clean.push(id);
      }

      // Close all clean tabs immediately
      for (const id of clean) closeTab(id, true);

      // Draft tabs — confirm one by one (discard / keep / cancel).
      for (const id of draft) {
        const tab = allTabs.find((t) => t.id === id);
        if (!tab) continue;
        const draftRule = discardableDraftRule(tab);
        if (!draftRule) {
          closeTab(id, true);
          continue;
        }
        const result = await confirmDiscardDraft(tab);
        if (result === 'cancel') return; // abort remaining
        if (result === 'discard' && workspaceId) {
          void applyRuleDelete(draftRule.uid, { workspaceId, surfaceId: 'workbench' });
        }
        closeTab(id, true);
      }

      // Confirm dirty tabs one by one
      for (const id of dirty) {
        const tab = allTabs.find((t) => t.id === id);
        if (!tab) continue;

        const result = await confirmUnsaved(tab);
        if (result === 'cancel') return; // abort remaining
        if (result === 'save') {
          if (isCreateDraftMode(tab)) {
            switchTab(id);
            setTimeout(() => saveRefMap.current.get(id)?.(), 50);
            continue; // don't close — save flow handles it
          }
          saveRefMap.current.get(id)?.();
        }
        closeTab(id, true);
      }
    },
    [allTabs, discardableDraftRule, workspaceId, closeTab, switchTab, saveRefMap, confirmUnsaved, confirmDiscardDraft],
  );

  // ── Derived batch handlers (leaf-scoped) ──────────────────────

  const handleCloseOther = useCallback(
    (tabId: string) => {
      const leafTabs = getLeafTabs(tabId);
      const ids = leafTabs.filter((t) => t.id !== tabId).map((t) => t.id);
      void handleBatchClose(ids);
    },
    [getLeafTabs, handleBatchClose],
  );

  const handleCloseAll = useCallback(() => {
    const leafTabs = getFocusedLeafTabs();
    void handleBatchClose(leafTabs.map((t) => t.id));
  }, [getFocusedLeafTabs, handleBatchClose]);

  const handleCloseUnmodified = useCallback(() => {
    for (const tab of getFocusedLeafTabs()) {
      if (!tab.dirty && !discardableDraftRule(tab)) closeTab(tab.id, true);
    }
  }, [getFocusedLeafTabs, discardableDraftRule, closeTab]);

  const handleCloseToLeft = useCallback(
    (tabId: string) => {
      const leafTabs = getLeafTabs(tabId);
      const idx = leafTabs.findIndex((t) => t.id === tabId);
      if (idx <= 0) return;
      const ids = leafTabs.slice(0, idx).map((t) => t.id);
      void handleBatchClose(ids);
    },
    [getLeafTabs, handleBatchClose],
  );

  const handleCloseToRight = useCallback(
    (tabId: string) => {
      const leafTabs = getLeafTabs(tabId);
      const idx = leafTabs.findIndex((t) => t.id === tabId);
      if (idx === -1 || idx === leafTabs.length - 1) return;
      const ids = leafTabs.slice(idx + 1).map((t) => t.id);
      void handleBatchClose(ids);
    },
    [getLeafTabs, handleBatchClose],
  );

  return {
    handleCloseTab,
    handleCloseOther,
    handleCloseAll,
    handleCloseUnmodified,
    handleCloseToLeft,
    handleCloseToRight,
  };
}
