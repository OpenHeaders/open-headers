/**
 * The JUnit reports' one escaping: the five characters XML keeps to
 * itself, the ampersand first so that no escape is escaped twice.
 */

import { describe, expect, it } from 'vitest';
import { xmlEscape } from '../../src/xml-escape';

describe('xmlEscape', () => {
  it('escapes the five characters, each once', () => {
    expect(xmlEscape(`<a href="x">Tom & Jerry's</a>`)).toBe(
      '&lt;a href=&quot;x&quot;&gt;Tom &amp; Jerry&apos;s&lt;/a&gt;',
    );
    expect(xmlEscape('&lt;')).toBe('&amp;lt;');
  });

  it('leaves every other text as it is', () => {
    expect(xmlEscape('notes.yaml:2:6 warning info-contact — 1 warning')).toBe(
      'notes.yaml:2:6 warning info-contact — 1 warning',
    );
    expect(xmlEscape('')).toBe('');
  });
});
