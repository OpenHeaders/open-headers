/**
 * StreamSplit — a grid over the sections under it. A section's row is the
 * press that folds it; a folded section is its row alone, kept in its
 * place in the order: atop the next open section, or at the foot.
 */

import StreamSplit, { type StreamSection } from '@openheaders/ui/panel/components/detail/streams/StreamSplit';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(cleanup);

function section(key: string, open: boolean, onOpenChange: (open: boolean) => void = vi.fn()): StreamSection {
  return { key, title: `Section ${key}`, open, onOpenChange, body: <div data-testid={`body-${key}`}>{key}</div> };
}

function renderSplit(sections: StreamSection[], layout: 'vertical' | 'horizontal' = 'vertical') {
  return render(
    <StreamSplit layout={layout} sections={sections}>
      <div data-testid="grid" />
    </StreamSplit>,
  );
}

const rowsIn = (root: Element | null): (string | null)[] =>
  Array.from(root?.querySelectorAll('.dt-stream-section-row') ?? []).map((row) => row.getAttribute('data-testid'));

describe('StreamSplit — one section', () => {
  it('an open section is its row over its body, and a press on the row asks to fold it', () => {
    const onOpenChange = vi.fn();
    const { container } = renderSplit([section('a', true, onOpenChange)]);
    expect(screen.getByTestId('grid')).toBeTruthy();
    const open = container.querySelector('.dt-stream-section');
    expect(rowsIn(open)).toEqual(['stream-section-a']);
    expect(screen.getByTestId('stream-section-a').hasAttribute('open')).toBe(true);
    expect(screen.getByTestId('body-a')).toBeTruthy();
    expect(container.querySelector('.dt-stream-split-foot')).toBeNull();
    fireEvent.click(screen.getByText('Section a'));
    expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
  });

  it('a folded section is its row alone, at the foot, and a press on the row asks to open it', () => {
    const onOpenChange = vi.fn();
    const { container } = renderSplit([section('a', false, onOpenChange)]);
    expect(screen.queryByTestId('body-a')).toBeNull();
    expect(container.querySelector('.dt-stream-section')).toBeNull();
    expect(rowsIn(container.querySelector('.dt-stream-split-foot'))).toEqual(['stream-section-a']);
    expect(screen.getByTestId('stream-section-a').hasAttribute('open')).toBe(false);
    fireEvent.click(screen.getByText('Section a'));
    expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(true);
  });

  it('the row follows the caller, never its own toggle: a press that changes nothing leaves it as it was', () => {
    renderSplit([section('a', true)]);
    fireEvent.click(screen.getByText('Section a'));
    expect(screen.getByTestId('stream-section-a').hasAttribute('open')).toBe(true);
    expect(screen.getByTestId('body-a')).toBeTruthy();
  });
});

describe('StreamSplit — two sections keep their order', () => {
  it('a folded section before an open one: its row stands atop the open one’s', () => {
    const { container } = renderSplit([section('a', false), section('b', true)]);
    expect(rowsIn(container.querySelector('.dt-stream-section'))).toEqual(['stream-section-a', 'stream-section-b']);
    expect(container.querySelector('.dt-stream-split-foot')).toBeNull();
    expect(screen.queryByTestId('body-a')).toBeNull();
    expect(screen.getByTestId('body-b')).toBeTruthy();
  });

  it('an open section before a folded one: the folded row is left for the foot', () => {
    const { container } = renderSplit([section('a', true), section('b', false)]);
    expect(rowsIn(container.querySelector('.dt-stream-section'))).toEqual(['stream-section-a']);
    expect(rowsIn(container.querySelector('.dt-stream-split-foot'))).toEqual(['stream-section-b']);
  });

  it('both folded: both rows at the foot, in their order', () => {
    const { container } = renderSplit([section('a', false), section('b', false)]);
    expect(container.querySelector('.dt-stream-section')).toBeNull();
    expect(rowsIn(container.querySelector('.dt-stream-split-foot'))).toEqual(['stream-section-a', 'stream-section-b']);
  });
});

describe('StreamSplit — side by side', () => {
  it('the open sections stand beside the grid, a folded one after them at that side’s foot', () => {
    const { container } = renderSplit([section('a', true), section('b', false)], 'horizontal');
    const side = container.querySelector('.dt-stream-split-side');
    expect(rowsIn(side?.querySelector('.dt-stream-section') ?? null)).toEqual(['stream-section-a']);
    expect(rowsIn(side?.querySelector('.dt-stream-split-foot') ?? null)).toEqual(['stream-section-b']);
    expect(container.querySelectorAll('.dt-stream-split-foot')).toHaveLength(1);
  });

  it('nothing open: no side stands, and the rows are under the grid', () => {
    const { container } = renderSplit([section('a', false)], 'horizontal');
    expect(container.querySelector('.dt-stream-split-side')).toBeNull();
    expect(rowsIn(container.querySelector('.dt-ws-split > .dt-stream-split-foot'))).toEqual(['stream-section-a']);
  });
});
