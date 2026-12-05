/**
 * What the Lint panel says of a spec's text and of the rules that check
 * it, read off the strip's own problems and standing:
 *   - the counts: nothing before the first read, the problems by grade
 *     (a rule's two lighter grades together), that there is none once
 *     the rules leave nothing open, that the rules are being checked
 *     while they have not answered;
 *   - where the strip's sentence of the rules is drawn: in the foot where
 *     the rules checked the text, with the counts where it says why they
 *     gave no answer here, nowhere while it has nothing to say;
 *   - the rules that did not check the text on this host;
 *   - that a format has no rules;
 *   - that the workspace has no rules file, only once the page knows;
 *   - the panel's own press to the rules file, unless the strip's
 *     sentence is that press already.
 */

import type { SpecProblem } from '@openheaders/core/spec-problems';
import type { SpecFormat } from '@openheaders/core/types';
import type { SpecRulesFile } from '@openheaders/ui/shared/hooks/readers/useSpecRulesFile';
import { specLintHere } from '@openheaders/ui/workbench/components/specs/lint/spec-lint-here';
import {
  NO_RULES_STANDING,
  type SpecRulesStanding,
} from '@openheaders/ui/workbench/components/specs/problems/spec-rules-standing';
import { describe, expect, it } from 'vitest';

const problem = (severity: SpecProblem['severity']): SpecProblem => ({
  severity,
  source: 'text',
  message: 'A problem.',
  place: null,
});

const ran = (
  rulesFile: Extract<SpecRulesStanding, { kind: 'ran' }>['rulesFile'] = { kind: 'none' },
): SpecRulesStanding => ({
  kind: 'ran',
  format: 'openapi',
  problems: [],
  leftOut: 0,
  rulesFile,
});

const NOT_KNOWN: SpecRulesFile = { known: false };
const NO_FILE: SpecRulesFile = { known: true, text: null };
const A_FILE: SpecRulesFile = { known: true, text: 'extends: []\n' };

const RULED: readonly SpecFormat[] = ['openapi-3.0', 'openapi-3.1', 'asyncapi'];
const UNRULED: readonly SpecFormat[] = ['protobuf', 'graphql'];

describe('specLintHere — the counts', () => {
  const counts = (problems: readonly SpecProblem[] | null, standing: SpecRulesStanding) =>
    specLintHere(problems, standing, true, 'openapi-3.1', NOT_KNOWN).counts;

  it('says nothing before the first read, whatever the rules say', () => {
    expect(counts(null, NO_RULES_STANDING)).toEqual({ kind: 'nothing' });
    expect(counts(null, ran())).toEqual({ kind: 'nothing' });
    expect(counts(null, { kind: 'pending' })).toEqual({ kind: 'nothing' });
  });

  it('counts the problems by grade, a rule’s two lighter grades together', () => {
    const problems = [
      problem('error'),
      problem('warning'),
      problem('warning'),
      problem('information'),
      problem('hint'),
    ];
    expect(counts(problems, ran())).toEqual({ kind: 'counted', errors: 1, warnings: 2, hints: 2 });
    expect(counts([problem('hint')], { kind: 'pending' })).toEqual({
      kind: 'counted',
      errors: 0,
      warnings: 0,
      hints: 1,
    });
  });

  it('says a text with no problem has none once the rules leave nothing open', () => {
    expect(counts([], NO_RULES_STANDING)).toEqual({ kind: 'clean' });
    expect(counts([], { kind: 'elsewhere', format: 'openapi' })).toEqual({ kind: 'clean' });
    expect(counts([], ran())).toEqual({ kind: 'clean' });
  });

  it('says the rules are being checked while they have not answered', () => {
    expect(counts([], { kind: 'pending' })).toEqual({ kind: 'checking' });
  });

  it('says nothing of a text with no listed problem where the strip’s sentence says why the rules gave no answer', () => {
    expect(counts([], { kind: 'gave-up' })).toEqual({ kind: 'nothing' });
    expect(counts([], { kind: 'failed', error: 'The room did not load.' })).toEqual({ kind: 'nothing' });
    expect(counts([], { kind: 'asked-again' })).toEqual({ kind: 'nothing' });
  });
});

describe('specLintHere — where the strip’s sentence of the rules is drawn', () => {
  const place = (problems: readonly SpecProblem[] | null, standing: SpecRulesStanding) =>
    specLintHere(problems, standing, true, 'openapi-3.1', NOT_KNOWN).rulesSentence;

  it('draws it in the foot where the rules checked the text, whatever they found', () => {
    expect(place([], ran())).toBe('foot');
    expect(place([problem('error')], ran({ kind: 'read' }))).toBe('foot');
  });

  it('draws it with the counts where it says the rules gave no answer here', () => {
    expect(place([], { kind: 'gave-up' })).toBe('counts');
    expect(place([], { kind: 'failed', error: 'The room did not load.' })).toBe('counts');
    expect(place([], { kind: 'asked-again' })).toBe('counts');
    expect(place([], { kind: 'elsewhere', format: 'openapi' })).toBe('counts');
  });

  it('draws none while the strip has nothing to say of the rules, and none before the first read', () => {
    expect(place([], NO_RULES_STANDING)).toBeNull();
    expect(place([], { kind: 'pending' })).toBeNull();
    expect(place(null, ran())).toBeNull();
    expect(place(null, { kind: 'gave-up' })).toBeNull();
  });
});

describe('specLintHere — the rules on this host', () => {
  it('names the format whose rules did not check the text here', () => {
    expect(specLintHere([], NO_RULES_STANDING, false, 'openapi-3.0', NOT_KNOWN).notCheckedHere).toBe('openapi');
    expect(specLintHere([], NO_RULES_STANDING, false, 'openapi-3.1', NOT_KNOWN).notCheckedHere).toBe('openapi');
    expect(
      specLintHere([], { kind: 'elsewhere', format: 'asyncapi' }, false, 'asyncapi', NOT_KNOWN).notCheckedHere,
    ).toBe('asyncapi');
  });

  it('names none where this host runs the rules, a text that does not read among them', () => {
    expect(specLintHere([], ran(), true, 'openapi-3.1', NOT_KNOWN).notCheckedHere).toBeNull();
    expect(specLintHere([problem('error')], NO_RULES_STANDING, true, 'asyncapi', NOT_KNOWN).notCheckedHere).toBeNull();
  });

  it('says a format has no rules, and names no rules that did not run for it', () => {
    for (const format of UNRULED) {
      const here = specLintHere([], NO_RULES_STANDING, false, format, NO_FILE);
      expect(here.formatHasNoRules).toBe(true);
      expect(here.notCheckedHere).toBeNull();
    }
    for (const format of RULED) {
      expect(specLintHere([], NO_RULES_STANDING, false, format, NO_FILE).formatHasNoRules).toBe(false);
    }
  });
});

describe('specLintHere — the rules file', () => {
  it('says the workspace has none only once the page knows, and only for a format with rules', () => {
    expect(specLintHere([], ran(), true, 'openapi-3.1', NO_FILE).noRulesFile).toBe(true);
    expect(specLintHere([], NO_RULES_STANDING, false, 'asyncapi', NO_FILE).noRulesFile).toBe(true);
    expect(specLintHere([], ran(), true, 'openapi-3.1', NOT_KNOWN).noRulesFile).toBe(false);
    expect(specLintHere([], ran({ kind: 'read' }), true, 'openapi-3.1', A_FILE).noRulesFile).toBe(false);
    for (const format of UNRULED) {
      expect(specLintHere([], NO_RULES_STANDING, false, format, NO_FILE).noRulesFile).toBe(false);
    }
  });

  it('offers its own press for a format with rules, on a host that runs them or not', () => {
    expect(specLintHere([], ran(), true, 'openapi-3.1', NO_FILE).offersRulesFile).toBe(true);
    expect(specLintHere([], { kind: 'pending' }, true, 'openapi-3.1', A_FILE).offersRulesFile).toBe(true);
    expect(specLintHere([], NO_RULES_STANDING, false, 'asyncapi', A_FILE).offersRulesFile).toBe(true);
    for (const format of UNRULED) {
      expect(specLintHere([], NO_RULES_STANDING, false, format, A_FILE).offersRulesFile).toBe(false);
    }
  });

  it('offers none where the strip’s sentence is the press already: the rules file checked the text, or was refused', () => {
    expect(specLintHere([], ran({ kind: 'read' }), true, 'openapi-3.1', A_FILE).offersRulesFile).toBe(false);
    const refused = ran({ kind: 'refused', refusals: [{ reason: 'unknown-key', about: 'functions', line: 0 }] });
    expect(specLintHere([], refused, true, 'openapi-3.1', A_FILE).offersRulesFile).toBe(false);
  });
});
