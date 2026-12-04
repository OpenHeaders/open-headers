/**
 * The text in the rules file's tab, beside the saved text it was last in
 * step with — what decides whether the tab holds work.
 *
 * A text nobody typed in follows the saved one: a teammate's change
 * takes its place, a rules file that is removed leaves the tab with no
 * text, and one that comes back is shown again. A text the person typed
 * in stays theirs whatever happens to the saved one, until it is saved
 * or typed back to the text it started from.
 *
 * A workspace has a rules file or none, so both sides can be `null`: no
 * text in the tab, no rules file saved.
 */

export interface RulesFileDraft {
  /** The text in the tab; `null` where the tab shows none. */
  text: string | null;
  /** The saved text the tab's text was last in step with; `null` for no rules file. */
  base: string | null;
}

export const NO_RULES_FILE_DRAFT: RulesFileDraft = { text: null, base: null };

/** Whether the tab's text differs from the saved text it started from. */
export function rulesFileDraftIsDirty(draft: RulesFileDraft): boolean {
  return draft.text !== draft.base;
}

/** The draft once the saved text is `saved`; the same draft where nothing follows. */
export function rulesFileDraftFollowing(draft: RulesFileDraft, saved: string | null): RulesFileDraft {
  const inStep: RulesFileDraft = { text: saved, base: saved };
  // The tab already shows the saved text: the save's own echo, or a text typed to match it.
  if (draft.text === saved) return draft.base === saved ? draft : inStep;
  return rulesFileDraftIsDirty(draft) ? draft : inStep;
}
