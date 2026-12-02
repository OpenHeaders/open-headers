/**
 * Format on YAML — the shared formatter's YAML leg: indentation evened,
 * the author's comments, order, flow collections and block scalars
 * kept, every digit of an integer kept, and a text that does not parse
 * refused with where.
 */

import '@openheaders/ui/workbench/settings/schema/editor';
import { isFormattableLanguage } from '@openheaders/ui/workbench/components/shared/CodeEditorActions';
import { FormatError, formatWithPrettier, isPrettierLanguage } from '@openheaders/ui/workbench/languages/prettier';
import { describe, expect, it } from 'vitest';

const format = (text: string) => formatWithPrettier(text, 'yaml');

describe('Format on YAML', () => {
  it('is offered: the language has a formatter', () => {
    expect(isPrettierLanguage('yaml')).toBe(true);
    expect(isFormattableLanguage('yaml')).toBe(true);
  });

  it('evens the indentation and the space after a colon', async () => {
    const text = ['openapi:   3.1.0', 'info:', '    title:  Notes API', '    version: 1.0.0', ''].join('\n');
    expect(await format(text)).toBe(
      ['openapi: 3.1.0', 'info:', '  title: Notes API', '  version: 1.0.0', ''].join('\n'),
    );
  });

  it('keeps comments where they stand', async () => {
    const text = [
      '# The public surface',
      'paths:',
      '    /notes: # every note',
      '        get:',
      '            # newest first',
      '            summary: List notes',
      '',
    ].join('\n');
    expect(await format(text)).toBe(
      [
        '# The public surface',
        'paths:',
        '  /notes: # every note',
        '    get:',
        '      # newest first',
        '      summary: List notes',
        '',
      ].join('\n'),
    );
  });

  it('keeps key order, flow collections and block scalars', async () => {
    const text = [
      'zeta: last',
      'alpha: first',
      'tags: [notes, users]',
      'description: |',
      '  First line.',
      '  Second line.',
      '',
    ].join('\n');
    expect(await format(text)).toBe(text);
  });

  it('keeps every digit of a large integer', async () => {
    expect(await format('maximum:   9223372036854775807\n')).toBe('maximum: 9223372036854775807\n');
  });

  it('never folds a long line', async () => {
    const long = `summary: ${'word '.repeat(60).trim()}\n`;
    expect(await format(long)).toBe(long);
  });

  it('closes a run of blank lines to one', async () => {
    const text = ['openapi: 3.1.0', '', '', '', 'info:', '  title: Notes API', ''].join('\n');
    expect(await format(text)).toBe(['openapi: 3.1.0', '', 'info:', '  title: Notes API', ''].join('\n'));
  });

  it('leaves a text of comments alone', async () => {
    const text = '# nothing here yet\n';
    expect(await format(text)).toBe(text);
  });

  it('refuses a text that does not parse, naming the place', async () => {
    const failure = await format('info:\n  title: "Notes API\n').catch((err: unknown) => err);
    expect(failure).toBeInstanceOf(FormatError);
    expect((failure as FormatError).message).toMatch(/Missing closing "quote \(3:1\)/);
  });
});
