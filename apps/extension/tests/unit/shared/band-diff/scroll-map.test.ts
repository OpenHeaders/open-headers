import { bandPath, bandRimPath, WAVE, wavePath } from '@openheaders/ui/shared/band-diff/model/band-path';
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

describe('wavePath', () => {
  const widths = { old: 50, divider: 40, new: 40 };
  // A fold's strip is one line: at 200–220 on the old side, at 260–280 on the new.
  const fold: Span = { oldTop: 200, oldBottom: 220, newTop: 260, newBottom: 280 };
  const points = wavePath(fold, widths)
    .slice(1)
    .split('L')
    .map((point) => point.split(',').map(Number));

  it('runs from the gutter’s left edge to its right', () => {
    expect(wavePath(fold, widths).startsWith('M0,210')).toBe(true);
    expect(points.at(-1)).toEqual([130, 267.9]);
    expect(points.map(([x]) => x)).toEqual([...Array.from({ length: 65 }, (_, index) => index * WAVE.step), 130]);
  });

  it('waves about the middle of each side’s strip over that side’s numbers', () => {
    for (const [x, y] of points) {
      if (x <= 50) expect(Math.abs(y - 210)).toBeLessThanOrEqual(WAVE.rise);
      if (x >= 90) expect(Math.abs(y - 270)).toBeLessThanOrEqual(WAVE.rise);
    }
    expect(points.some(([, y]) => y < 210)).toBe(true);
    expect(points.some(([x, y]) => x >= 90 && y > 270)).toBe(true);
  });

  it('crosses the divider between the two heights and never past them', () => {
    for (const [x, y] of points) {
      if (x > 50 && x < 90) {
        expect(y).toBeGreaterThanOrEqual(210 - WAVE.rise);
        expect(y).toBeLessThanOrEqual(270 + WAVE.rise);
      }
    }
  });

  it('is a level wave where both sides hold the fold at one height', () => {
    const level = wavePath({ oldTop: 40, oldBottom: 60, newTop: 40, newBottom: 60 }, widths);
    for (const point of level.slice(1).split('L')) {
      expect(Math.abs(Number(point.split(',')[1]) - 50)).toBeLessThanOrEqual(WAVE.rise);
    }
  });

  it('starts where the old pane’s line ends: its phase is how far along the viewer’s one wave the gutter stands', () => {
    const level: Span = { oldTop: 40, oldBottom: 60, newTop: 40, newBottom: 60 };
    const heights = (phase: number): Map<number, number> =>
      new Map(
        wavePath(level, widths, phase)
          .slice(1)
          .split('L')
          .map((point) => point.split(',').map(Number) as [number, number]),
      );
    const run = heights(0);
    expect(run.get(WAVE.length / 4)).toBe(50 - WAVE.rise);
    expect(run.get((WAVE.length * 3) / 4)).toBe(50 + WAVE.rise);
    expect(heights(6).get(0)).toBe(run.get(6));
    expect(heights(6).get(10)).toBe(run.get(16));
    expect(heights(WAVE.length).get(4)).toBe(run.get(4));
  });
});

describe('bandRimPath', () => {
  const widths = { old: 40, divider: 40, new: 60 };

  it('draws the top and the bottom of a band half a pixel inside it, from one edge of the gutter to the other', () => {
    const span: Span = { oldTop: 18, oldBottom: 36, newTop: 54, newBottom: 90 };
    expect(bandRimPath(span, widths)).toBe(
      'M0,18.5H40C60,18.5 60,54.5 80,54.5H140' + 'M0,35.5H40C60,35.5 60,89.5 80,89.5H140',
    );
    expect(bandPath(span, widths).startsWith('M0,18H40C60,18 60,54 80,54H140')).toBe(true);
  });

  it('draws both lines as one where a side holds no line of the change', () => {
    const rim = bandRimPath({ oldTop: 18, oldBottom: 18, newTop: 54, newBottom: 72 }, widths);
    expect(rim.split(/(?=M)/)).toEqual([
      'M0,18.5H40C60,18.5 60,54.5 80,54.5H140',
      'M0,18.5H40C60,18.5 60,71.5 80,71.5H140',
    ]);
  });
});
