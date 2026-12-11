/**
 * How far a popover hung from a held place moves sideways to stand inside
 * what it is drawn in — the cookie form at a narrow page.
 */

import { popoverInsideShift, VIEWPORT_PAD } from '@openheaders/ui/shared/popover';
import { describe, expect, it } from 'vitest';

const POPUP = 404;
const PAGE = { from: 0, width: 760 };

describe('popoverInsideShift', () => {
  it('leaves a popover that hangs whole inside the room where it is', () => {
    // A button whose right edge is 715 px in: the popover spans 311 to 715.
    expect(popoverInsideShift({ left: 697, width: 18 }, POPUP, 'right', PAGE)).toBe(0);
    expect(popoverInsideShift({ left: 40, width: 72 }, POPUP, 'left', PAGE)).toBe(0);
  });

  it('moves a popover hung by its right edge to the margin inside the left edge', () => {
    // A row's pencil at 321 to 339 of a page 760 wide: hung from it the popover starts at -65.
    const shift = popoverInsideShift({ left: 321, width: 18 }, POPUP, 'right', PAGE);
    expect(shift).toBe(65 + VIEWPORT_PAD);
    expect(321 + 18 + shift - POPUP).toBe(VIEWPORT_PAD);
  });

  it('moves a popover hung by its left edge back from the right edge', () => {
    const shift = popoverInsideShift({ left: 500, width: 72 }, POPUP, 'left', PAGE);
    expect(500 + shift + POPUP).toBe(PAGE.width - VIEWPORT_PAD);
  });

  it('measures from where the room starts', () => {
    // A pane scrolled 100 px sideways: its edge in sight is at 100.
    const shift = popoverInsideShift({ left: 421, width: 18 }, POPUP, 'right', { from: 100, width: 760 });
    expect(421 + 18 + shift - POPUP).toBe(100 + VIEWPORT_PAD);
  });

  it('keeps the left edge in where the room is narrower than the popover', () => {
    const narrow = { from: 0, width: 300 };
    expect(180 + 18 + popoverInsideShift({ left: 180, width: 18 }, POPUP, 'right', narrow) - POPUP).toBe(VIEWPORT_PAD);
    expect(40 + popoverInsideShift({ left: 40, width: 72 }, POPUP, 'left', narrow)).toBe(VIEWPORT_PAD);
  });
});
