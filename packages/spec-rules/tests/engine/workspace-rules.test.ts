/**
 * The engine for a workspace's rules file — a rules text that reads
 * makes an engine, one that is refused makes none and says why, and the
 * last text's engine is kept: the same text again is not read twice,
 * another text takes its place.
 */

import { describe, expect, it } from 'vitest';
import { workspaceRules } from '../../src/engine/workspace-rules';

const HOUSE_RULES = `rules:
  house-owner:
    given: $.info
    then:
      field: x-owner
      function: truthy
`;

describe('workspaceRules', () => {
  it('makes an engine of a rules text that reads', () => {
    const rules = workspaceRules(HOUSE_RULES);
    if (!rules.ok) throw new Error('refused');
    expect(Object.keys(rules.engine.ruleset?.rules ?? {})).toEqual(['house-owner']);
  });

  it('makes no engine of a text that is refused, and says why', () => {
    expect(workspaceRules(HOUSE_RULES.replace('$.info', '$.info[?(@.title.match(/x/))]'))).toEqual({
      ok: false,
      refusals: [{ reason: 'given', about: 'call', line: 2 }],
    });
  });

  it('keeps the engine of the last text and of no text before it', () => {
    const first = workspaceRules(HOUSE_RULES);
    expect(workspaceRules(HOUSE_RULES)).toBe(first);
    const other = workspaceRules(HOUSE_RULES.replace('x-owner', 'x-team'));
    expect(other).not.toBe(first);
    expect(workspaceRules(HOUSE_RULES.replace('x-owner', 'x-team'))).toBe(other);
    expect(workspaceRules(HOUSE_RULES)).not.toBe(first);
  });

  it('keeps a refused text too, so it is read once', () => {
    const refused = workspaceRules('rules: 7\n');
    expect(refused.ok).toBe(false);
    expect(workspaceRules('rules: 7\n')).toBe(refused);
  });
});
