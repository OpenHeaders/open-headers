/**
 * `WorkingLine` — a window's one sign of work is the pulse a request's
 * Send plays: the sweep while its work is out (a git verb at the host,
 * a read the person pressed Refresh for), the pass it is on finished
 * when the work ends, and no line after it — a read lands on no state
 * of its own. A write does: with a landing the sweep ends in a line of
 * that tone, once for each write.
 */

import { WorkingLine } from '@openheaders/ui/shared/working-line';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

// React registers onAnimationIteration under a vendor-prefixed name when
// the window lacks AnimationEvent, as jsdom's does.
vi.hoisted(() => {
  const scope = globalThis as unknown as { AnimationEvent?: typeof Event };
  if (typeof scope.AnimationEvent === 'undefined') scope.AnimationEvent = Event;
});

afterEach(cleanup);

const phase = (): string | null => screen.queryByTestId('oh-send-pulse')?.getAttribute('data-phase') ?? null;
const tone = (): string | null => screen.queryByTestId('oh-send-pulse')?.getAttribute('data-tone') ?? null;

describe('WorkingLine', () => {
  it('shows nothing at rest', () => {
    render(<WorkingLine active={false} />);
    expect(phase()).toBeNull();
  });

  it('plays the sweep along the top edge while work is out', () => {
    render(<WorkingLine active />);
    expect(phase()).toBe('inflight');
    expect(screen.getByTestId('oh-send-pulse').getAttribute('data-axis')).toBe('x');
  });

  it('finishes the pass it is on when the work ends, then goes dark with no line', () => {
    const view = render(<WorkingLine active />);
    view.rerender(<WorkingLine active={false} />);
    expect(phase()).toBe('inflight');
    fireEvent.animationIteration(screen.getByTestId('oh-send-pulse'));
    expect(phase()).toBeNull();
  });

  it('keeps sweeping past the end of a pass while the work is still out', () => {
    render(<WorkingLine active />);
    fireEvent.animationIteration(screen.getByTestId('oh-send-pulse'));
    expect(phase()).toBe('inflight');
  });

  it('ends a write in a line of how it went, which fades to nothing', () => {
    const view = render(<WorkingLine active landing={null} />);
    view.rerender(<WorkingLine active={false} landing="success" />);
    expect(phase()).toBe('settled');
    expect(tone()).toBe('success');
    fireEvent.animationEnd(screen.getByTestId('oh-send-pulse'));
    expect(phase()).toBeNull();
  });

  it('plays the line again for the next write that ends the same way, and a failed one in its own tone', () => {
    const view = render(<WorkingLine active landing={null} />);
    view.rerender(<WorkingLine active={false} landing="success" />);
    fireEvent.animationEnd(screen.getByTestId('oh-send-pulse'));
    view.rerender(<WorkingLine active landing={null} />);
    expect(phase()).toBe('inflight');
    view.rerender(<WorkingLine active={false} landing="success" />);
    expect(phase()).toBe('settled');
    view.rerender(<WorkingLine active landing={null} />);
    view.rerender(<WorkingLine active={false} landing="error" />);
    expect(tone()).toBe('error');
  });

  it('plays no line for a read that follows a write: the landing it rests on is an old one', () => {
    const view = render(<WorkingLine active landing={null} />);
    view.rerender(<WorkingLine active={false} landing="success" />);
    fireEvent.animationEnd(screen.getByTestId('oh-send-pulse'));
    view.rerender(<WorkingLine active landing="success" />);
    view.rerender(<WorkingLine active={false} landing="success" />);
    expect(phase()).toBe('inflight');
    fireEvent.animationIteration(screen.getByTestId('oh-send-pulse'));
    expect(phase()).toBeNull();
  });
});
