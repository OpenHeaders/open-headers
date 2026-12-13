/**
 * Whose toolbar the onboarding page's first card draws: the person's own
 * browser where its menu has a drawing, Chrome's in every other.
 */

import { BROWSER_KINDS } from '@openheaders/core/utils';
import { describe, expect, it } from 'vitest';
import { toolbarOf } from '@/onboarding/toolbar';

describe('the toolbar the first card draws', () => {
  it('is Edge’s in Edge and Firefox’s in Firefox', () => {
    expect(toolbarOf('edge')).toBe('edge');
    expect(toolbarOf('firefox')).toBe('firefox');
  });

  it('is Chrome’s in every other browser, Safari and one that is not known included', () => {
    const others = BROWSER_KINDS.filter((browser) => browser !== 'edge' && browser !== 'firefox');
    expect(others).toContain('safari');
    expect(others).toContain('unknown');
    expect(others.map(toolbarOf)).toEqual(others.map(() => 'chrome'));
  });
});
