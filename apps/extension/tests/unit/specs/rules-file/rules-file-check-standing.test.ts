/**
 * The standing an answered ask about the rules file leaves — the file
 * reads; it is refused, a row a refusal on its place in the text that
 * was asked about; the rules could not run, with their sentence; they
 * were given up on the text; and nothing for an ask a newer text took
 * the place of.
 */

import {
  NO_RULES_FILE_STANDING,
  rulesFileStandingAfter,
} from '@openheaders/ui/workbench/components/specs/rules-file/rules-file-check-standing';
import { describe, expect, it } from 'vitest';

const TEXT = 'rules:\n  owner-is-named:\n    then:\n      function: checkOwner\n';

describe('rulesFileStandingAfter', () => {
  it('says a file that reads', () => {
    expect(rulesFileStandingAfter(TEXT, { kind: 'read' })).toEqual({ kind: 'read' });
  });

  it('lists a refused file’s refusals as rows placed in the asked text', () => {
    const standing = rulesFileStandingAfter(TEXT, {
      kind: 'refused',
      refusals: [
        { reason: 'unknown-function', about: 'checkOwner', line: 3 },
        { reason: 'too-large', about: null, line: null },
      ],
    });
    expect(standing).toEqual({
      kind: 'refused',
      rows: [
        { reason: 'too-large', about: null, place: null },
        { reason: 'unknown-function', about: 'checkOwner', place: { start: 41, end: 61, line: 4 } },
      ],
    });
    expect(TEXT.slice(41, 61)).toBe('function: checkOwner');
  });

  it('keeps a failure’s sentence', () => {
    expect(rulesFileStandingAfter(TEXT, { kind: 'failed', error: 'The room did not load.' })).toEqual({
      kind: 'failed',
      error: 'The room did not load.',
    });
  });

  it('says the rules were given up on the text', () => {
    expect(rulesFileStandingAfter(TEXT, { kind: 'gave-up' })).toEqual({ kind: 'gave-up' });
  });

  it('leaves nothing for an ask a newer text took the place of', () => {
    expect(rulesFileStandingAfter(TEXT, { kind: 'superseded' })).toBeNull();
  });

  it('has a standing that says nothing', () => {
    expect(NO_RULES_FILE_STANDING).toEqual({ kind: 'none' });
  });
});
