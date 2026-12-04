// @vitest-environment jsdom
/**
 * RulesFileStrip — the strip under the rules file's text: no strip on a
 * host that says nothing of a rules file; nothing said while the first
 * answer is out; "The rules file reads" on a text that reads; the red
 * count on a refused one, which opens the list of refusals (closed until
 * pressed), a row with a place handing that place back; at its right
 * that a rules file is checked on another browser, that the reading did
 * not finish or could not run with the press that asks again, or that a
 * person's ask is out.
 */

import type { SpecProblem } from '@openheaders/ui/workbench/components/specs/problems/spec-problem';
import RulesFileStrip from '@openheaders/ui/workbench/components/specs/rules-file/RulesFileStrip';
import type { RulesFileCheckStanding } from '@openheaders/ui/workbench/components/specs/rules-file/rules-file-check-standing';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(cleanup);

const PLACE = { start: 41, end: 61, line: 4 };
const REFUSED: RulesFileCheckStanding = {
  kind: 'refused',
  rows: [
    { reason: 'too-large', about: null, place: null },
    { reason: 'unknown-function', about: 'checkOwner', place: PLACE },
  ],
};
const PROBLEMS: SpecProblem[] = [
  { severity: 'error', source: 'document', message: 'The text is larger than a rules file may be', place: null },
  { severity: 'error', source: 'document', message: '“checkOwner” is not one of the rules’ functions', place: PLACE },
];
const NONE: SpecProblem[] = [];

function strip(standing: RulesFileCheckStanding, problems: readonly SpecProblem[] = NONE) {
  const onReveal = vi.fn();
  const onCheckAgain = vi.fn();
  const element = (next: RulesFileCheckStanding, nextProblems: readonly SpecProblem[]) => (
    <RulesFileStrip standing={next} problems={nextProblems} onCheckAgain={onCheckAgain} onReveal={onReveal} />
  );
  const view = render(element(standing, problems));
  return {
    onReveal,
    onCheckAgain,
    container: view.container,
    redraw: (next: RulesFileCheckStanding, nextProblems: readonly SpecProblem[] = NONE) =>
      view.rerender(element(next, nextProblems)),
  };
}

describe('RulesFileStrip', () => {
  it('draws no strip on a host that says nothing of a rules file', () => {
    const { container } = strip({ kind: 'none' });
    expect(container.innerHTML).toBe('');
  });

  it('says nothing while the first answer is out', () => {
    strip({ kind: 'pending' });
    expect(screen.queryByTestId('spec-problems-clean')).toBeNull();
    expect(screen.queryByTestId('spec-problems-errors')).toBeNull();
    expect(screen.queryByTestId('spec-rules-line')).toBeNull();
  });

  it('says the rules file reads', () => {
    strip({ kind: 'read' });
    expect(screen.getByTestId('spec-problems-clean').textContent).toBe('The rules file reads');
    expect(screen.queryByTestId('spec-rules-line')).toBeNull();
  });

  it('counts a refused text’s refusals in red and keeps their list closed until the count is pressed', () => {
    strip(REFUSED, PROBLEMS);
    expect(screen.getByTestId('spec-problems-errors').textContent).toBe('2 errors');
    expect(screen.queryByTestId('spec-problems-clean')).toBeNull();
    expect(screen.queryByTestId('spec-problems-list')).toBeNull();
    fireEvent.click(screen.getByTestId('spec-problems-errors'));
    expect(screen.getAllByTestId('spec-problem-row')).toHaveLength(2);
  });

  it('draws a refusal as its sentence and its line, and hands a pressed row’s place back', () => {
    const { onReveal } = strip(REFUSED, PROBLEMS);
    fireEvent.click(screen.getByTestId('spec-problems-errors'));
    const [whole, placed] = screen.getAllByTestId('spec-problem-row');
    expect(whole.tagName).toBe('DIV');
    expect(whole.textContent).toBe('The text is larger than a rules file may be');
    expect(placed.tagName).toBe('BUTTON');
    expect(placed.textContent).toBe('“checkOwner” is not one of the rules’ functionsLine 4');
    expect(screen.queryByTestId('spec-problem-rule')).toBeNull();
    fireEvent.click(placed);
    expect(onReveal).toHaveBeenCalledExactlyOnceWith(PLACE);
  });

  it('closes the list once the text reads, and says so', () => {
    const { redraw } = strip(REFUSED, PROBLEMS);
    fireEvent.click(screen.getByTestId('spec-problems-errors'));
    redraw({ kind: 'read' });
    expect(screen.queryByTestId('spec-problems-list')).toBeNull();
    expect(screen.getByTestId('spec-problems-clean').textContent).toBe('The rules file reads');
  });

  it('says where a rules file is checked on a browser that reads none, and no more', () => {
    strip({ kind: 'elsewhere' });
    expect(screen.getByTestId('spec-rules-line').textContent).toBe('A rules file is checked in Chrome and Edge');
    expect(screen.queryByTestId('spec-problems-clean')).toBeNull();
    expect(screen.queryByTestId('spec-rules-again')).toBeNull();
  });

  it('says the reading did not finish, and the press asks again', () => {
    const { onCheckAgain, redraw } = strip({ kind: 'gave-up' });
    expect(screen.getByTestId('spec-rules-sentence').textContent).toBe('The rules did not finish on this text');
    expect(screen.queryByTestId('spec-problems-clean')).toBeNull();
    fireEvent.click(screen.getByTestId('spec-rules-again'));
    expect(onCheckAgain).toHaveBeenCalledTimes(1);
    redraw({ kind: 'asked-again' });
    expect(screen.getByTestId('spec-rules-line').textContent).toBe('Checking the rules…');
    expect(screen.queryByTestId('spec-rules-again')).toBeNull();
  });

  it('says why the rules could not run, in the first line of the reason, with the same press', () => {
    const { onCheckAgain } = strip({ kind: 'failed', error: 'The room did not load.\n  at frame 3' });
    expect(screen.getByTestId('spec-rules-sentence').textContent).toBe(
      'The rules could not run: The room did not load.',
    );
    fireEvent.click(screen.getByTestId('spec-rules-again'));
    expect(onCheckAgain).toHaveBeenCalledTimes(1);
  });
});
