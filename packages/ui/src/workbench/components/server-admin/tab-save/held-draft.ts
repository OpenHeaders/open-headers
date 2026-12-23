/**
 * What the Administration tab asks of each draft it holds — the Users
 * page's, the Members page's, the Access page's — so one Save writes
 * them all: whether anything in it is unsaved, and its own save, which
 * says how it ended and shows nothing itself.
 */

import type { EffectCallback } from 'react';

export interface DraftSaveOutcome {
  readonly sent: number;
  /** What the first change that did not land said, or `null` when every one landed. */
  readonly firstFailure: string | null;
}

export const NOTHING_SENT: DraftSaveOutcome = { sent: 0, firstFailure: null };

export interface HeldDraft {
  readonly isDirty: boolean;
  readonly saving: boolean;
  save(): Promise<DraftSaveOutcome>;
}

/** What a tab body is handed by the shell to gate its unsaved work. */
export interface TabSaveGate {
  onDirtyChange?: (dirty: boolean) => void;
  registerSaveRef?: (save: () => void) => ReturnType<EffectCallback>;
}
