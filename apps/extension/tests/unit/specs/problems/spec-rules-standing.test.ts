/**
 * How a text stands to the rules — the standing an answered check
 * leaves (findings as problems of the text that was asked with how the
 * check stood to the rules file, a failure in its sentence, the rules
 * given up, nothing for a check a newer text took the place of),
 * whether a text reads, and which problems the strip counts: the app's
 * own readers' first, then the rules'; the spots a generated collection
 * would not keep leave the list only where the host runs the rules.
 */

import type { RulesFileStanding } from '@openheaders/spec-rules/rules-file-refusal';
import type { SpecProblem } from '@openheaders/ui/workbench/components/specs/problems/spec-problem';
import {
  NO_RULES_STANDING,
  rulesLeaveNothingOpen,
  type SpecRulesStanding,
  shownSpecProblems,
  specTextReads,
  standingAfter,
} from '@openheaders/ui/workbench/components/specs/problems/spec-rules-standing';
import { describe, expect, it } from 'vitest';

const TEXT = 'openapi: 3.1.0\npaths: {}\n';

const STOPPED: SpecProblem = { severity: 'error', source: 'text', message: 'Does not read', place: null };
const NOT_KEPT: SpecProblem = { severity: 'warning', source: 'conversion', message: 'paths: nothing', place: null };
const OF_THE_DOCUMENT: SpecProblem = {
  severity: 'warning',
  source: 'document',
  message: 'A census issue',
  place: null,
};
const OF_A_RULE: SpecProblem = {
  severity: 'information',
  source: { rule: 'info-contact' },
  message: 'Info object must have "contact" object.',
  place: { start: 0, end: 7, line: 1 },
};

const RAN: SpecRulesStanding = {
  kind: 'ran',
  format: 'openapi',
  problems: [OF_A_RULE],
  leftOut: 0,
  rulesFile: { kind: 'none' },
};

const REFUSED: RulesFileStanding = {
  kind: 'refused',
  refusals: [
    { reason: 'unknown-function', about: 'houseCheck', line: 4 },
    { reason: 'unknown-key', about: 'functions', line: 0 },
  ],
};

describe('standingAfter', () => {
  it('turns the findings into problems of the text that was asked, with the count left out', () => {
    const standing = standingAfter(TEXT, 'openapi', {
      kind: 'findings',
      findings: [
        {
          rule: 'info-contact',
          grade: 'information',
          message: 'Info object must have "contact" object.',
          span: { start: { line: 0, character: 0 }, end: { line: 0, character: 7 } },
        },
      ],
      leftOut: 12,
      rulesFile: { kind: 'none' },
    });
    expect(standing).toEqual({
      kind: 'ran',
      format: 'openapi',
      problems: [OF_A_RULE],
      leftOut: 12,
      rulesFile: { kind: 'none' },
    });
  });

  it('keeps how the check stood to the rules file: its rules checked the text, or it was refused with every reason', () => {
    const answered = (rulesFile: RulesFileStanding) =>
      standingAfter(TEXT, 'openapi', { kind: 'findings', findings: [], leftOut: 0, rulesFile });
    expect(answered({ kind: 'read' })).toMatchObject({ kind: 'ran', rulesFile: { kind: 'read' } });
    expect(answered(REFUSED)).toMatchObject({ kind: 'ran', rulesFile: REFUSED });
  });

  it('keeps a failure in its sentence and says the rules were given up', () => {
    expect(standingAfter(TEXT, 'asyncapi', { kind: 'failed', error: 'The room did not load.' })).toEqual({
      kind: 'failed',
      error: 'The room did not load.',
    });
    expect(standingAfter(TEXT, 'asyncapi', { kind: 'gave-up' })).toEqual({ kind: 'gave-up' });
  });

  it('leaves no standing for a check a newer text took the place of', () => {
    expect(standingAfter(TEXT, 'openapi', { kind: 'superseded' })).toBeNull();
  });
});

describe('rulesLeaveNothingOpen', () => {
  it('lets a text be called clean where no rules run here, or once they have answered', () => {
    expect(rulesLeaveNothingOpen(NO_RULES_STANDING)).toBe(true);
    expect(rulesLeaveNothingOpen({ kind: 'elsewhere', format: 'asyncapi' })).toBe(true);
    expect(rulesLeaveNothingOpen(RAN)).toBe(true);
  });

  it('does not while the rules are out, were given up, or could not run', () => {
    expect(rulesLeaveNothingOpen({ kind: 'pending' })).toBe(false);
    expect(rulesLeaveNothingOpen({ kind: 'asked-again' })).toBe(false);
    expect(rulesLeaveNothingOpen({ kind: 'gave-up' })).toBe(false);
    expect(rulesLeaveNothingOpen({ kind: 'failed', error: 'The room did not load.' })).toBe(false);
  });
});

describe('specTextReads', () => {
  it('reads a text with no problem, or with warnings alone', () => {
    expect(specTextReads([])).toBe(true);
    expect(specTextReads([NOT_KEPT, OF_THE_DOCUMENT])).toBe(true);
  });

  it('does not read a text one of the readers stopped on', () => {
    expect(specTextReads([NOT_KEPT, STOPPED])).toBe(false);
  });
});

describe('shownSpecProblems', () => {
  it('shows nothing before the first read', () => {
    expect(shownSpecProblems(null, true, RAN)).toBeNull();
  });

  it("lists the readers' problems first, then the rules'", () => {
    expect(shownSpecProblems([OF_THE_DOCUMENT], true, RAN)).toEqual([OF_THE_DOCUMENT, OF_A_RULE]);
  });

  it('leaves what a generated collection would not keep out where the host runs the rules', () => {
    expect(shownSpecProblems([NOT_KEPT, OF_THE_DOCUMENT], true, NO_RULES_STANDING)).toEqual([OF_THE_DOCUMENT]);
    expect(shownSpecProblems([NOT_KEPT, OF_THE_DOCUMENT], true, { kind: 'gave-up' })).toEqual([OF_THE_DOCUMENT]);
  });

  it('keeps them where the host runs no rules, whatever it says of them', () => {
    expect(shownSpecProblems([NOT_KEPT], false, NO_RULES_STANDING)).toEqual([NOT_KEPT]);
    expect(shownSpecProblems([NOT_KEPT], false, { kind: 'elsewhere', format: 'openapi' })).toEqual([NOT_KEPT]);
  });

  it('hands back a list of its own', () => {
    const read = [OF_THE_DOCUMENT];
    expect(shownSpecProblems(read, false, NO_RULES_STANDING)).not.toBe(read);
  });
});
