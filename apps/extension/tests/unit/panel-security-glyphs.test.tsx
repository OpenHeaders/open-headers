// @vitest-environment jsdom
/**
 * The Sec cell's SameSite letter and the column's own explanation of
 * it: Lax — what a browser gives a cookie that names nothing — draws
 * plain, the yellow is kept for a cookie sent across sites, and the
 * legend both tables show says the same.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import {
  type SecurityGlyphSubject,
  SecurityGlyphs,
  securityLegendSections,
} from '@openheaders/ui/panel/components/detail/cookies/SecurityGlyphs';
import { cleanup, render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';

afterEach(cleanup);

function sameSiteLetter(over: Partial<SecurityGlyphSubject>): Element {
  const { container } = render(<SecurityGlyphs row={{ name: 'sid', ...over }} />);
  const letters = container.querySelectorAll('.dt-cookie-glyph');
  expect(letters).toHaveLength(3);
  return letters[2];
}

function toneOf(letter: Element): string {
  const tone = [...letter.classList].find((name) => name.startsWith('dt-cookie-glyph--'));
  return tone?.slice('dt-cookie-glyph--'.length) ?? '';
}

describe('the SameSite letter of the Sec cell', () => {
  it('draws a Lax cookie’s letter plain, not in the warning colour', () => {
    expect(toneOf(sameSiteLetter({ sameSite: 'lax', secure: true }))).toBe('on');
    expect(toneOf(sameSiteLetter({ sameSite: 'Lax' }))).toBe('on');
  });

  it('keeps the yellow for a cookie sent on every cross-site request', () => {
    expect(toneOf(sameSiteLetter({ sameSite: 'no_restriction', secure: true }))).toBe('warn');
    expect(toneOf(sameSiteLetter({ sameSite: 'None', secure: true }))).toBe('warn');
  });

  it('draws Strict green, None without Secure red and no SameSite gray', () => {
    expect(toneOf(sameSiteLetter({ sameSite: 'strict' }))).toBe('good');
    expect(toneOf(sameSiteLetter({ sameSite: 'no_restriction' }))).toBe('err');
    expect(toneOf(sameSiteLetter({}))).toBe('off');
  });
});

describe('the Sec column’s legend', () => {
  function colourLines(): ReactNode[][] {
    let lines: ReactNode[][] = [];
    function Probe() {
      const sections = securityLegendSections(useT());
      lines = (sections[1].items ?? []).map((item) => [item.label, item.desc]);
      return null;
    }
    render(<Probe />);
    return lines;
  }

  it('names Lax on its plain line and None on its yellow line', () => {
    const lines = colourLines();
    expect(lines.map(([colour]) => colour)).toEqual(['green', 'plain', 'yellow', 'red', 'gray']);
    expect(lines[1]).toEqual(['plain', 'Lax — sent on top-level cross-site GETs.']);
    expect(lines[2]).toEqual(['yellow', 'None — sent on every cross-site request.']);
  });
});
