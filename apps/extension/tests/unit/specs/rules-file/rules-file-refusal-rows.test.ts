/**
 * A rules file's refusals as rows — a refusal's line becomes the place
 * of that line's own text in the text that was asked about, past its
 * indent; a line past the text's last is held to the last; a refusal of
 * the whole text has no place; the reason and what it is about ride as
 * they came; rows come out top to bottom with a refusal of the whole
 * text first.
 */

import type { RulesFileRefusal } from '@openheaders/spec-rules/rules-file-refusal';
import { rulesFileRefusalRows } from '@openheaders/ui/workbench/components/specs/rules-file/rules-file-refusal-rows';
import { describe, expect, it } from 'vitest';

const TEXT = [
  '# Payments house rules',
  'extends:',
  '  - payments:house',
  'rules:',
  '  owner-is-named:',
  '    then:',
  '\t  function: checkOwner',
  '    ',
  '',
].join('\n');

const refusal = (overrides: Partial<RulesFileRefusal> = {}): RulesFileRefusal => ({
  reason: 'unknown-function',
  about: 'checkOwner',
  line: 6,
  ...overrides,
});

const placed = (text: string, line: number) => {
  const [row] = rulesFileRefusalRows(text, [refusal({ line })]);
  return row.place;
};

describe('rulesFileRefusalRows', () => {
  it('keeps a refusal’s reason and what it is about', () => {
    expect(rulesFileRefusalRows(TEXT, [refusal()])).toEqual([
      { reason: 'unknown-function', about: 'checkOwner', place: expect.any(Object) },
    ]);
    expect(rulesFileRefusalRows(TEXT, [refusal({ reason: 'field-as-path', about: null })])[0]).toMatchObject({
      reason: 'field-as-path',
      about: null,
    });
  });

  it('places a refusal on its line’s own text, past spaces and tabs, with the line counted from 1', () => {
    const place = placed(TEXT, 6);
    expect(place).toMatchObject({ line: 7 });
    expect(TEXT.slice(place?.start, place?.end)).toBe('function: checkOwner');

    const listed = placed(TEXT, 2);
    expect(listed).toMatchObject({ line: 3 });
    expect(TEXT.slice(listed?.start, listed?.end)).toBe('- payments:house');
  });

  it('places a refusal of a line with no indent on the whole line', () => {
    const place = placed(TEXT, 0);
    expect(place).toEqual({ start: 0, end: 22, line: 1 });
    expect(TEXT.slice(0, 22)).toBe('# Payments house rules');
  });

  it('places a refusal of a line of spaces on the whole line, and of an empty line on its one spot', () => {
    const spaces = placed(TEXT, 7);
    expect(TEXT.slice(spaces?.start, spaces?.end)).toBe('    ');
    expect(spaces).toMatchObject({ line: 8 });

    const empty = placed(TEXT, 8);
    expect(empty).toEqual({ start: TEXT.length, end: TEXT.length, line: 9 });
  });

  it('places a refusal of an emptied text on its first line', () => {
    expect(rulesFileRefusalRows('', [refusal({ reason: 'not-a-rules-file', about: null, line: 0 })])).toEqual([
      { reason: 'not-a-rules-file', about: null, place: { start: 0, end: 0, line: 1 } },
    ]);
  });

  it('holds a line past the text’s last to the last line', () => {
    expect(placed('rules:\n  a: off', 40)).toEqual({ start: 9, end: 15, line: 2 });
  });

  it('gives no place to a refusal of the whole text', () => {
    expect(rulesFileRefusalRows(TEXT, [refusal({ reason: 'too-large', about: null, line: null })])).toEqual([
      { reason: 'too-large', about: null, place: null },
    ]);
  });

  it('lists a refusal of the whole text first, then the others top to bottom', () => {
    const rows = rulesFileRefusalRows(TEXT, [
      refusal({ about: 'third', line: 6 }),
      refusal({ about: 'second', line: 2 }),
      refusal({ reason: 'too-large', about: 'first', line: null }),
    ]);
    expect(rows.map((row) => row.about)).toEqual(['first', 'second', 'third']);
  });

  it('answers no row for no refusal', () => {
    expect(rulesFileRefusalRows(TEXT, [])).toEqual([]);
  });
});
