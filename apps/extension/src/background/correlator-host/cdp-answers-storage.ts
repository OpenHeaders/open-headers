/**
 * The user's Debug mode answers, kept in `chrome.storage.session`.
 *
 * An answer must outlive the background: a Cancel leaves no debugger
 * session to keep the worker awake, and a woken worker rebuilds its asks
 * from live inputs — without the kept answers it would attach the very
 * tab the user cancelled. Session storage clears when the browser closes,
 * which is when tab ids end, so an answer never outlives what it answers.
 *
 * Reads are synchronous (the reconciler derives inside its convergence
 * step), so they come from memory hydrated at startup; `ready` resolves
 * when that is done and the reconciler attaches nothing before it. What
 * is dropped before hydration ends stays dropped: the kept snapshot never
 * brings back an answer the running worker already let go of.
 */

import { type CdpScopeMode, cdpScopeModeSchema } from '@openheaders/core/types';
import * as v from 'valibot';
import type { CdpAnswers } from './cdp-asks';

const STORAGE_KEY = 'oh.cdpAnswers';

interface StoredAnswers {
  readonly refused: Record<string, string[]>;
  readonly paused?: CdpScopeMode;
  readonly pausedFollow?: string;
}

function sessionArea(): chrome.storage.StorageArea | null {
  return chrome?.storage?.session ?? null;
}

function isStringList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

export function createSessionCdpAnswers(): CdpAnswers {
  const refused = new Map<number, string[]>();
  let paused: CdpScopeMode | undefined;
  let pausedFollow: string | undefined;
  let hydrated = false;
  let clearedEarly = false;
  let changedEarly = false;
  // What storage holds, as last read or written — an equal write is skipped.
  let kept = '';
  const forgottenEarly = new Set<number>();

  const ready = (async () => {
    const area = sessionArea();
    try {
      const raw: unknown = area ? (await area.get(STORAGE_KEY))?.[STORAGE_KEY] : undefined;
      if (raw !== undefined) kept = JSON.stringify(raw);
      if (!clearedEarly && typeof raw === 'object' && raw !== null) {
        const stored = raw as Partial<StoredAnswers>;
        for (const [key, sessions] of Object.entries(stored.refused ?? {})) {
          const tabId = Number(key);
          if (Number.isInteger(tabId) && isStringList(sessions) && !forgottenEarly.has(tabId)) {
            refused.set(tabId, sessions);
          }
        }
        if (v.is(cdpScopeModeSchema, stored.paused)) paused = stored.paused;
        if (typeof stored.pausedFollow === 'string') pausedFollow = stored.pausedFollow;
      }
    } catch {
      // Storage unavailable — the answers live in memory for this run.
    }
    hydrated = true;
    forgottenEarly.clear();
    if (changedEarly) persist();
  })();

  function persist(): void {
    // A write before the kept answers are read would drop the ones not yet in memory.
    if (!hydrated) {
      changedEarly = true;
      return;
    }
    const area = sessionArea();
    if (!area) return;
    const stored: StoredAnswers = {
      refused: Object.fromEntries(refused),
      ...(paused !== undefined ? { paused } : {}),
      ...(pausedFollow !== undefined ? { pausedFollow } : {}),
    };
    const next = JSON.stringify(stored);
    const nothing = refused.size === 0 && paused === undefined && pausedFollow === undefined;
    if (next === kept || (kept === '' && nothing)) return;
    kept = next;
    void area.set({ [STORAGE_KEY]: stored }).catch(() => {});
  }

  return {
    ready,
    refusedSessions: (tabId) => refused.get(tabId) ?? [],
    pausedScope: () => paused,
    pausedFollow: () => pausedFollow,
    refuseSessions(tabId, sessions) {
      refused.set(tabId, [...new Set([...(refused.get(tabId) ?? []), ...sessions])]);
      persist();
    },
    pauseScope(mode) {
      paused = mode;
      persist();
    },
    resumeScope() {
      if (paused === undefined) return;
      paused = undefined;
      persist();
    },
    pauseFollow(turnOn) {
      pausedFollow = turnOn;
      persist();
    },
    resumeFollow() {
      if (pausedFollow === undefined) return;
      pausedFollow = undefined;
      persist();
    },
    forgetTab(tabId) {
      if (!hydrated) forgottenEarly.add(tabId);
      if (refused.delete(tabId) || !hydrated) persist();
    },
    clear() {
      if (!hydrated) clearedEarly = true;
      refused.clear();
      paused = undefined;
      pausedFollow = undefined;
      persist();
    },
  };
}
