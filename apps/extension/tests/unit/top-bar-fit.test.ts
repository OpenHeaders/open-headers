/**
 * The top bar's fit: which face its own contents leave room for. The
 * widths are the built web app's — the rails 36 px each, the right
 * group 297, the title with its gap 234, the left group 357 without the
 * title and 90 more with the git placeholder in it.
 */

import { TOP_BAR_SEARCH_WIDTH, topBarFit } from '@openheaders/ui/workbench/components/shell/top-bar-fit';
import { describe, expect, it } from 'vitest';

const bar = { rails: 72, title: 234, right: 297 };
const CLEARANCE = 24;

describe('topBarFit', () => {
  it('keeps the title while the whole row fits beside a full search box, to the pixel', () => {
    const whole = bar.rails + 357 + bar.title + TOP_BAR_SEARCH_WIDTH + CLEARANCE + bar.right;
    expect(topBarFit({ ...bar, left: 357, available: whole })).toBe('full');
    expect(topBarFit({ ...bar, left: 357, available: whole - 1 })).toBe('no-title');
  });

  it('drops the title alone where that is enough, and folds the search box only below it', () => {
    const withoutTitle = bar.rails + 447 + TOP_BAR_SEARCH_WIDTH + CLEARANCE + bar.right;
    expect(topBarFit({ ...bar, left: 447, available: 1280 })).toBe('no-title');
    expect(topBarFit({ ...bar, left: 447, available: withoutTitle })).toBe('no-title');
    expect(topBarFit({ ...bar, left: 447, available: withoutTitle - 1 })).toBe('compact');
  });

  it('answers by the contents, not the window: a short left group keeps its title in a narrow window', () => {
    expect(topBarFit({ ...bar, left: 120, available: 1100 })).toBe('full');
    expect(topBarFit({ ...bar, left: 600, available: 1400 })).toBe('no-title');
  });

  it('never returns to a fuller face as the room shrinks', () => {
    const order = { full: 0, 'no-title': 1, compact: 2 };
    let last = 0;
    for (let available = 1600; available >= 600; available -= 7) {
      const now = order[topBarFit({ ...bar, left: 447, available })];
      expect(now).toBeGreaterThanOrEqual(last);
      last = now;
    }
    expect(last).toBe(2);
  });
});
