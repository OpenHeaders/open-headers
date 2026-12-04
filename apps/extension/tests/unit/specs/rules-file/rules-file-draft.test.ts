/**
 * The text in the rules file's tab beside the saved text — a text nobody
 * typed in follows the saved one (a teammate's change, a removal, a file
 * that comes back); a typed-in text stays, whatever happens to the saved
 * one, until it is saved or typed back to where it started; a started
 * rules file is work until it is saved.
 */

import {
  NO_RULES_FILE_DRAFT,
  type RulesFileDraft,
  rulesFileDraftFollowing,
  rulesFileDraftIsDirty,
} from '@openheaders/ui/workbench/components/specs/rules-file/rules-file-draft';
import { describe, expect, it } from 'vitest';

const HOUSE = '# Payments house rules\nrules:\n  operation-description: error\n';
const TEAMMATES = `${HOUSE}  operation-tags: warn\n`;
const TYPED = `${HOUSE}  info-contact: off\n`;

const inStepWith = (saved: string | null): RulesFileDraft => ({ text: saved, base: saved });

describe('the rules file’s draft', () => {
  it('holds nothing and no work where there is no text and no rules file', () => {
    expect(rulesFileDraftIsDirty(NO_RULES_FILE_DRAFT)).toBe(false);
    expect(rulesFileDraftFollowing(NO_RULES_FILE_DRAFT, null)).toBe(NO_RULES_FILE_DRAFT);
  });

  it('takes the saved text when the page first knows it', () => {
    const draft = rulesFileDraftFollowing(NO_RULES_FILE_DRAFT, HOUSE);
    expect(draft).toEqual(inStepWith(HOUSE));
    expect(rulesFileDraftIsDirty(draft)).toBe(false);
  });

  it('stays the same draft while the saved text stands', () => {
    const draft = inStepWith(HOUSE);
    expect(rulesFileDraftFollowing(draft, HOUSE)).toBe(draft);
  });

  it('follows a teammate’s change while nobody typed in it', () => {
    expect(rulesFileDraftFollowing(inStepWith(HOUSE), TEAMMATES)).toEqual(inStepWith(TEAMMATES));
  });

  it('is left with no text when the rules file is removed, and shows one that comes back', () => {
    const removed = rulesFileDraftFollowing(inStepWith(HOUSE), null);
    expect(removed).toEqual(NO_RULES_FILE_DRAFT);
    expect(rulesFileDraftFollowing(removed, TEAMMATES)).toEqual(inStepWith(TEAMMATES));
  });

  it('follows a saved text that is emptied, as a text', () => {
    expect(rulesFileDraftFollowing(inStepWith(HOUSE), '')).toEqual(inStepWith(''));
  });

  it('keeps a typed-in text whatever happens to the saved one', () => {
    const typed: RulesFileDraft = { text: TYPED, base: HOUSE };
    expect(rulesFileDraftIsDirty(typed)).toBe(true);
    expect(rulesFileDraftFollowing(typed, TEAMMATES)).toBe(typed);
    expect(rulesFileDraftFollowing(typed, null)).toBe(typed);
  });

  it('is in step again once its own text is the saved one', () => {
    const saved = rulesFileDraftFollowing({ text: TYPED, base: HOUSE }, TYPED);
    expect(saved).toEqual(inStepWith(TYPED));
    expect(rulesFileDraftIsDirty(saved)).toBe(false);
  });

  it('follows the saved text once a typed-in text is typed back to where it started', () => {
    const typedBack: RulesFileDraft = { text: HOUSE, base: HOUSE };
    expect(rulesFileDraftFollowing(typedBack, TEAMMATES)).toEqual(inStepWith(TEAMMATES));
  });

  it('counts a started rules file as work until it is saved', () => {
    const started: RulesFileDraft = { text: HOUSE, base: null };
    expect(rulesFileDraftIsDirty(started)).toBe(true);
    expect(rulesFileDraftFollowing(started, null)).toBe(started);
    expect(rulesFileDraftFollowing(started, HOUSE)).toEqual(inStepWith(HOUSE));
  });

  it('counts an emptied text as a text: work beside a saved one, and never the absence of one', () => {
    const emptied: RulesFileDraft = { text: '', base: HOUSE };
    expect(rulesFileDraftIsDirty(emptied)).toBe(true);
    expect(rulesFileDraftFollowing(emptied, HOUSE)).toBe(emptied);
    expect(rulesFileDraftFollowing(emptied, null)).toBe(emptied);
  });
});
