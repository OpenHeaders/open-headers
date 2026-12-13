/**
 * What the onboarding page's first card is about in each browser: the
 * allowing in Safari, the pin in every other — in the person's own
 * toolbar where its menu has a drawing, in Chrome's elsewhere.
 */

import { BROWSER_KINDS } from '@openheaders/core/utils';
import { describe, expect, it } from 'vitest';
import { firstCardOf } from '@/onboarding/first-card';

describe('the first card', () => {
  it('is the allowing in Safari, which has no pin and asks site by site', () => {
    expect(firstCardOf('safari')).toEqual({ step: 'allow' });
  });

  it('is the pin in Edge’s toolbar in Edge and in Firefox’s in Firefox', () => {
    expect(firstCardOf('edge')).toEqual({ step: 'pin', toolbar: 'edge' });
    expect(firstCardOf('firefox')).toEqual({ step: 'pin', toolbar: 'firefox' });
  });

  it('is the pin in Chrome’s toolbar in every other browser, one that is not known included', () => {
    const others = BROWSER_KINDS.filter((browser) => !['safari', 'edge', 'firefox'].includes(browser));
    expect(others).toContain('chrome');
    expect(others).toContain('unknown');
    expect(others.map(firstCardOf)).toEqual(others.map(() => ({ step: 'pin', toolbar: 'chrome' })));
  });
});
