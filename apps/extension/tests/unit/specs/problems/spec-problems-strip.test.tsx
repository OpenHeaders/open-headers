// @vitest-environment jsdom
/**
 * SpecProblemsStrip — the strip under a spec's text: nothing before the
 * first read, the clean line on a text with no problem, the counts
 * otherwise; a count opens the list above the strip, where a row with
 * a place hands that place back and a problem of the whole document is
 * a plain row; the list closes with the last problem and stays closed.
 */

import SpecProblemsStrip from '@openheaders/ui/workbench/components/specs/problems/SpecProblemsStrip';
import type { SpecProblem } from '@openheaders/ui/workbench/components/specs/problems/spec-problem';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(cleanup);

const PLACED: SpecProblem = {
  severity: 'error',
  source: 'text',
  message: 'Nested mappings are not allowed at line 2, column 10:\n\ninfo: one: two\n         ^\n',
  place: { start: 24, end: 24, line: 2 },
};
const WHOLE: SpecProblem = {
  severity: 'warning',
  source: 'conversion',
  message: 'paths: nothing to convert',
  place: null,
};

describe('SpecProblemsStrip', () => {
  it('shows nothing before the first read and the clean line on a text with no problem', () => {
    const { rerender } = render(<SpecProblemsStrip problems={null} onReveal={vi.fn()} />);
    expect(screen.queryByTestId('spec-problems-clean')).toBeNull();
    expect(screen.queryByTestId('spec-problems-errors')).toBeNull();
    rerender(<SpecProblemsStrip problems={[]} onReveal={vi.fn()} />);
    expect(screen.getByTestId('spec-problems-clean').textContent).toBe('No problems found');
  });

  it('counts by severity and keeps the list closed until a count is pressed', () => {
    render(<SpecProblemsStrip problems={[PLACED, WHOLE]} onReveal={vi.fn()} />);
    expect(screen.getByTestId('spec-problems-errors').textContent).toBe('1 error');
    expect(screen.getByTestId('spec-problems-warnings').textContent).toBe('1 warning');
    expect(screen.queryByTestId('spec-problems-clean')).toBeNull();
    expect(screen.queryByTestId('spec-problems-list')).toBeNull();
    expect(screen.getByTestId('spec-problems-errors').getAttribute('aria-expanded')).toBe('false');
  });

  it('opens the list from either count and closes it from either', () => {
    render(<SpecProblemsStrip problems={[PLACED, WHOLE]} onReveal={vi.fn()} />);
    fireEvent.click(screen.getByTestId('spec-problems-warnings'));
    expect(screen.getAllByTestId('spec-problem-row')).toHaveLength(2);
    expect(screen.getByTestId('spec-problems-errors').getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(screen.getByTestId('spec-problems-errors'));
    expect(screen.queryByTestId('spec-problems-list')).toBeNull();
  });

  it('draws a row as its sentence and its line, and hands a pressed row’s place back', () => {
    const onReveal = vi.fn();
    render(<SpecProblemsStrip problems={[PLACED, WHOLE]} onReveal={onReveal} />);
    fireEvent.click(screen.getByTestId('spec-problems-errors'));
    const [placed, whole] = screen.getAllByTestId('spec-problem-row');
    expect(placed.tagName).toBe('BUTTON');
    expect(placed.textContent).toBe('Nested mappings are not allowed at line 2, column 10:Line 2');
    expect(whole.tagName).toBe('DIV');
    expect(whole.textContent).toBe('paths: nothing to convert');
    fireEvent.click(placed);
    expect(onReveal).toHaveBeenCalledExactlyOnceWith(PLACED.place);
    fireEvent.click(whole);
    expect(onReveal).toHaveBeenCalledTimes(1);
  });

  it('closes the list with the last problem and keeps it closed when one comes back', () => {
    const { rerender } = render(<SpecProblemsStrip problems={[PLACED]} onReveal={vi.fn()} />);
    fireEvent.click(screen.getByTestId('spec-problems-errors'));
    expect(screen.getByTestId('spec-problems-list')).toBeTruthy();
    rerender(<SpecProblemsStrip problems={[]} onReveal={vi.fn()} />);
    expect(screen.queryByTestId('spec-problems-list')).toBeNull();
    rerender(<SpecProblemsStrip problems={[PLACED]} onReveal={vi.fn()} />);
    expect(screen.queryByTestId('spec-problems-list')).toBeNull();
    expect(screen.getByTestId('spec-problems-errors').getAttribute('aria-expanded')).toBe('false');
  });
});
