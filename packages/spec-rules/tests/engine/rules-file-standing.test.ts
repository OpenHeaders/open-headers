/**
 * How a rules file stands by itself — a text that reads is said to
 * read, one that is refused is said with every refusal on its line, and
 * the answer is the one a text's check gives beside its findings; the
 * engine kept for the workspace's own rules file is left where it is.
 */

import { describe, expect, it } from 'vitest';
import { lintSpecText } from '../../src/engine/lint';
import { rulesFileStanding } from '../../src/engine/rules-file-standing';
import { workspaceRules } from '../../src/engine/workspace-rules';

const HOUSE_RULES = `rules:
  house-owner:
    given: $.info
    then:
      field: x-owner
      function: truthy
`;

const SPEC = 'openapi: 3.1.0\ninfo:\n  title: Notes API\n  version: 1.0.0\npaths: {}\n';

describe('rulesFileStanding', () => {
  it('says a rules file that reads', () => {
    expect(rulesFileStanding(HOUSE_RULES)).toEqual({ kind: 'read' });
    expect(rulesFileStanding('extends: spectral:oas\n')).toEqual({ kind: 'read' });
  });

  it('says a refused file with every refusal on its line', () => {
    const text = HOUSE_RULES.replace('truthy', 'checkOwner').replace('rules:', 'functions: [checkOwner]\nrules:');
    expect(rulesFileStanding(text)).toEqual({
      kind: 'refused',
      refusals: [
        { reason: 'unknown-key', about: 'functions', line: 0 },
        { reason: 'unknown-function', about: 'checkOwner', line: 6 },
      ],
    });
  });

  it('says an emptied text and a text that is no rules file as refused, never as no rules file', () => {
    expect(rulesFileStanding('')).toMatchObject({ kind: 'refused' });
    expect(rulesFileStanding('openapi: 3.1.0\n')).toEqual({
      kind: 'refused',
      refusals: [{ reason: 'not-a-rules-file', about: null, line: 0 }],
    });
  });

  it('says a text past what a rules file may be as refused whole', () => {
    expect(rulesFileStanding(`${HOUSE_RULES}# ${'x'.repeat(200_000)}\n`)).toEqual({
      kind: 'refused',
      refusals: [{ reason: 'too-large', about: null, line: null }],
    });
  });

  it.each([
    ['a file that reads', HOUSE_RULES],
    ['a file that is refused', HOUSE_RULES.replace('truthy', 'checkOwner')],
  ])('answers what a check says of %s beside its findings', async (_name, rules) => {
    const { rulesFile } = await lintSpecText(SPEC, 'openapi', rules);
    expect(rulesFileStanding(rules)).toEqual(rulesFile);
  });

  it('leaves the engine kept for the workspace’s own rules file in place', () => {
    const kept = workspaceRules(HOUSE_RULES);
    rulesFileStanding(HOUSE_RULES.replace('x-owner', 'x-team'));
    expect(workspaceRules(HOUSE_RULES)).toBe(kept);
  });
});
