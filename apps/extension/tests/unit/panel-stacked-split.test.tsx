// @vitest-environment jsdom
/**
 * StackedSplit — two panes one above the other: the divider gives the upper
 * one a share of the height, and neither pane is dragged below its least.
 */

import { StackedSplit } from '@openheaders/ui/panel/components/StackedSplit';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';

beforeAll(() => {
  HTMLElement.prototype.setPointerCapture = () => {};
  HTMLElement.prototype.releasePointerCapture = () => {};
  HTMLElement.prototype.hasPointerCapture = () => true;
});

afterEach(cleanup);

/** The split drawn 400 high, from 100 down. */
function renderSplit(initialTopShare?: number) {
  render(<StackedSplit top={<p>the form</p>} bottom={<p>the answer</p>} initialTopShare={initialTopShare} />);
  const divider = screen.getByTestId('oh-stacked-split-divider');
  const container = divider.parentElement as HTMLElement;
  container.getBoundingClientRect = () => ({ top: 100, height: 400 }) as DOMRect;
  const upper = container.querySelector('section') as HTMLElement;
  return { divider, upper };
}

const dragTo = (divider: HTMLElement, clientY: number): void => {
  fireEvent.pointerDown(divider, { pointerId: 1, clientY: 300 });
  fireEvent.pointerMove(divider, { pointerId: 1, clientY });
  fireEvent.pointerUp(divider, { pointerId: 1, clientY });
};

describe('StackedSplit', () => {
  it('draws both panes, the upper one at half the height unless told another share', () => {
    const { upper } = renderSplit();
    expect(screen.getByText('the form')).toBeTruthy();
    expect(screen.getByText('the answer')).toBeTruthy();
    expect(upper.style.flex).toBe('0 0 50%');
    cleanup();
    expect(renderSplit(0.6).upper.style.flex).toBe('0 0 60%');
  });

  it('gives the upper pane the share its divider is dragged to', () => {
    const { divider, upper } = renderSplit();
    dragTo(divider, 400);
    expect(upper.style.flex).toBe('0 0 75%');
  });

  it('drags neither pane below its least height', () => {
    const { divider, upper } = renderSplit();
    dragTo(divider, 0);
    expect(upper.style.flex).toBe('0 0 24%');
    dragTo(divider, 9000);
    expect(upper.style.flex).toBe('0 0 76%');
  });

  it('moves with the pointer only while its divider is held', () => {
    const { divider, upper } = renderSplit();
    fireEvent.pointerMove(divider, { pointerId: 1, clientY: 400 });
    expect(upper.style.flex).toBe('0 0 50%');
  });
});
