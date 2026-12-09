import { describe, expect, it } from 'vitest';
import { buildEmptyRule } from '../../src/utils/rule-defaults';

describe('a blank rule', () => {
  it('of the inject type says outright that it does not bypass the page’s CSP, as the rule form writes it', () => {
    expect(buildEmptyRule('inject', 'New Inject Rule')).toEqual({
      name: 'New Inject Rule',
      enabled: true,
      conditions: [],
      type: 'inject',
      action: { injectType: 'script', code: '', source: 'code', position: 'head', bypassCSP: false },
    });
  });
});
