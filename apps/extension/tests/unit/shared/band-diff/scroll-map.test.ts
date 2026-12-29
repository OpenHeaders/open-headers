import { bandPath } from '@openheaders/ui/shared/band-diff/model/band-path';
import { type Span, transferOffset } from '@openheaders/ui/shared/band-diff/model/scroll-map';
import { describe, expect, it } from 'vitest';

// Lines are 20 px. Lines 5–7 of the new side were added (old side: a point at 100);
// further down, two old lines (200–240) became five new ones (260–360).
const added: Span = { oldTop: 100, oldBottom: 100, newTop: 100, newBottom: 160 };
const grown: Span = { oldTop: 200, oldBottom: 240, newTop: 260, newBottom: 360 };
const spans = [added, grown];
const oldEnd = 400;
const newEnd = 520;

describe('transferOffset', () => {
  it('maps a place straight across when nothing has changed', () => {
    expect(transferOffset([], 400, 400, 130, 'old')).toBe(130);
    expect(transferOffset([], 400, 400, 130, 'new')).toBe(130);
  });

  it('maps unchanged text before the first change straight across', () => {
    expect(transferOffset(spans, oldEnd, newEnd, 60, 'old')).toBe(60);
    expect(transferOffset(spans, oldEnd, newEnd, 60, 'new')).toBe(60);
  });

  it('holds the old side at the point while the new side passes through added lines', () => {
    expect(transferOffset(spans, oldEnd, newEnd, 100, 'new')).toBe(100);
    expect(transferOffset(spans, oldEnd, newEnd, 130, 'new')).toBe(100);
    expect(transferOffset(spans, oldEnd, newEnd, 159, 'new')).toBe(100);
  });

  it('jumps the new side past added lines once the old side crosses their point', () => {
    expect(transferOffset(spans, oldEnd, newEnd, 99, 'old')).toBe(99);
    expect(transferOffset(spans, oldEnd, newEnd, 100, 'old')).toBe(160);
  });

  it('carries the offset between two changes across the unchanged text', () => {
    expect(transferOffset(spans, oldEnd, newEnd, 150, 'old')).toBe(210);
    expect(transferOffset(spans, oldEnd, newEnd, 210, 'new')).toBe(150);
  });

  it('follows a change line for line, then waits at the end of the shorter side', () => {
    expect(transferOffset(spans, oldEnd, newEnd, 220, 'old')).toBe(280);
    expect(transferOffset(spans, oldEnd, newEnd, 280, 'new')).toBe(220);
    expect(transferOffset(spans, oldEnd, newEnd, 330, 'new')).toBe(240);
  });

  it('maps the text after the last change to the other side’s tail', () => {
    expect(transferOffset(spans, oldEnd, newEnd, 320, 'old')).toBe(440);
    expect(transferOffset(spans, oldEnd, newEnd, 520, 'new')).toBe(400);
  });
});

describe('bandPath', () => {
  const widths = { old: 50, divider: 40, new: 40 };

  it('runs level over each number column and curves across the divider', () => {
    expect(bandPath(grown, widths)).toBe('M0,200H50C70,200 70,260 90,260H130V360H90C70,360 70,240 50,240H0Z');
  });

  it('keeps a mouth of one pixel on a side that has nothing', () => {
    expect(bandPath(added, widths)).toBe('M0,100H50C70,100 70,100 90,100H130V160H90C70,160 70,101 50,101H0Z');
  });
});
