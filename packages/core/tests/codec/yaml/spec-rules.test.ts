import { describe, expect, it } from 'vitest';
import { parseSpecRules, serializeSpecRules } from '../../../src/codec/yaml/spec-rules';
import { SPEC_RULES_TEXT_MAX_LENGTH } from '../../../src/schemas/spec-rules';

const HOUSE_RULES = [
  '# The house rules of openheaders.io',
  'rules:',
  '  house-owner:   # every operation names its owner',
  '    given: $.paths[*][*]',
  '    then: { field: x-owner, function: truthy }',
  '',
].join('\n');

describe('the rules file in the workspace tree', () => {
  it('reads a file as its text, and writes the text as the file', () => {
    const read = parseSpecRules(HOUSE_RULES);
    expect(read).toEqual({ text: HOUSE_RULES });
    expect(serializeSpecRules(read)).toBe(HOUSE_RULES);
  });

  it.each([
    ['comments and a spacing of its own', 'rules:    {}   # none yet\n'],
    ['Windows line ends', 'rules:\r\n  a: off\r\n'],
    ['no line end at its end', 'rules: {}'],
    ['JSON', '{"rules":{}}'],
    ['a text that is no rules file at all', ':\n  - [unclosed'],
    ['nothing', ''],
  ])('keeps a text with %s byte for byte', (_what, text) => {
    expect(serializeSpecRules(parseSpecRules(text))).toBe(text);
  });

  it('reads a text as long as a rules file may be, and none longer', () => {
    const longest = '#'.repeat(SPEC_RULES_TEXT_MAX_LENGTH);
    expect(parseSpecRules(longest).text).toHaveLength(SPEC_RULES_TEXT_MAX_LENGTH);
    expect(() => parseSpecRules(`${longest}#`)).toThrow();
  });
});
