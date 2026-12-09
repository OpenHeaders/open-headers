/**
 * The ground of the workflow graph's pane — a field of dots that moves
 * with a pan and spreads with a zoom.
 *
 * The dots stand twenty apart at rest; the field follows the view's
 * origin; zoomed out, it keeps every second dot for as long as two would
 * stand closer than they should.
 */

import { GROUND_STEP, groundGapAt, groundStyleOf } from '@openheaders/ui/workbench/components/live/graph-ground';
import { describe, expect, it } from 'vitest';

describe('the graph’s ground', () => {
  it('spreads with a zoom in, and at rest stands a step apart', () => {
    expect(GROUND_STEP).toBe(20);
    expect(groundGapAt(1)).toBe(20);
    expect(groundGapAt(2)).toBe(40);
    expect(groundGapAt(0.75)).toBe(15);
  });

  it('keeps every second dot once two would stand under ten pixels apart', () => {
    expect(groundGapAt(0.5)).toBe(10);
    expect(groundGapAt(0.45)).toBe(18);
    expect(groundGapAt(0.25)).toBe(10);
    expect(groundGapAt(0.2)).toBe(16);
    for (const scale of [0.05, 0.1, 0.3, 0.49, 0.9]) expect(groundGapAt(scale)).toBeGreaterThanOrEqual(10);
  });

  it('keeps its rest gap for a scale of nothing', () => {
    expect(groundGapAt(0)).toBe(20);
    expect(groundGapAt(Number.NaN)).toBe(20);
  });

  it('follows the view: the field starts where the graph’s origin stands, a dot’s radius before it', () => {
    const style = groundStyleOf({ x: 272, y: 40, scale: 1 });

    expect(style.backgroundSize).toBe('20px 20px');
    expect(style.backgroundPosition).toBe('271px 39px');
    expect(style.backgroundImage).toContain('var(--oh-wf-ground-dot)');
    expect(groundStyleOf({ x: -30, y: 0, scale: 2 }).backgroundSize).toBe('40px 40px');
    expect(groundStyleOf({ x: -30, y: 0, scale: 2 }).backgroundPosition).toBe('-31px -1px');
  });
});
