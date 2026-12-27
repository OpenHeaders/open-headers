// @vitest-environment jsdom
/**
 * SpecProblemsStrip — the strip under a spec's text: nothing before the
 * first read, the clean line on a text with no problem, the counts
 * otherwise (a rule's two lighter grades share one); a count opens the
 * list above the strip, where a row with a place hands that place back
 * and a problem of the whole document is a plain row; the rule column
 * is drawn only when a rule found a problem; the list closes with the
 * last problem and stays closed. At its right the strip says how the
 * text stands to the rules (which rules checked it: the built-in ones,
 * the rules file's, or the built-in ones because the rules file was not
 * used), and offers the press that asks again. A sentence that names the
 * rules file is the press that opens its tab where a shell hands the way
 * there, and plain text where none does.
 */

import type { SpecProblem } from '@openheaders/core/spec-problems';
import type { RulesFileStanding } from '@openheaders/spec-rules/rules-file-refusal';
import SpecProblemsStrip from '@openheaders/ui/workbench/components/specs/problems/SpecProblemsStrip';
import {
  NO_RULES_STANDING,
  type SpecRulesStanding,
} from '@openheaders/ui/workbench/components/specs/problems/spec-rules-standing';
import { OpenRulesFileProvider } from '@openheaders/ui/workbench/hooks/OpenRulesFileContext';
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
const OF_A_RULE: SpecProblem = {
  severity: 'warning',
  source: { rule: 'operation-operationId' },
  message: 'Operation must have "operationId".',
  place: { start: 40, end: 60, line: 4 },
};
const INFORMATION: SpecProblem = { ...OF_A_RULE, severity: 'information', source: { rule: 'info-contact' } };
const HINT: SpecProblem = { ...OF_A_RULE, severity: 'hint', source: { rule: 'tag-description' } };

function strip(problems: readonly SpecProblem[] | null, rules: SpecRulesStanding = NO_RULES_STANDING) {
  const onReveal = vi.fn();
  const onCheckAgain = vi.fn();
  const element = (next: readonly SpecProblem[] | null, standing: SpecRulesStanding) => (
    <SpecProblemsStrip problems={next} rules={standing} onCheckAgain={onCheckAgain} onReveal={onReveal} />
  );
  const view = render(element(problems, rules));
  return {
    onReveal,
    onCheckAgain,
    redraw: (next: readonly SpecProblem[] | null, standing: SpecRulesStanding = NO_RULES_STANDING) =>
      view.rerender(element(next, standing)),
  };
}

describe('SpecProblemsStrip', () => {
  it('shows nothing before the first read and the clean line on a text with no problem', () => {
    const { redraw } = strip(null);
    expect(screen.queryByTestId('spec-problems-clean')).toBeNull();
    expect(screen.queryByTestId('spec-problems-errors')).toBeNull();
    redraw([]);
    expect(screen.getByTestId('spec-problems-clean').textContent).toBe('No problems found');
  });

  it('counts by severity and keeps the list closed until a count is pressed', () => {
    strip([PLACED, WHOLE]);
    expect(screen.getByTestId('spec-problems-errors').textContent).toBe('1 error');
    expect(screen.getByTestId('spec-problems-warnings').textContent).toBe('1 warning');
    expect(screen.queryByTestId('spec-problems-hints')).toBeNull();
    expect(screen.queryByTestId('spec-problems-clean')).toBeNull();
    expect(screen.queryByTestId('spec-problems-list')).toBeNull();
    expect(screen.getByTestId('spec-problems-errors').getAttribute('aria-expanded')).toBe('false');
  });

  it('counts a rule’s two lighter grades together, and that count opens the list too', () => {
    strip([INFORMATION, HINT, HINT]);
    expect(screen.getByTestId('spec-problems-hints').textContent).toBe('3 hints');
    expect(screen.queryByTestId('spec-problems-errors')).toBeNull();
    expect(screen.queryByTestId('spec-problems-warnings')).toBeNull();
    fireEvent.click(screen.getByTestId('spec-problems-hints'));
    expect(screen.getAllByTestId('spec-problem-row')).toHaveLength(3);
  });

  it('opens the list from either count and closes it from either', () => {
    strip([PLACED, WHOLE]);
    fireEvent.click(screen.getByTestId('spec-problems-warnings'));
    expect(screen.getAllByTestId('spec-problem-row')).toHaveLength(2);
    expect(screen.getByTestId('spec-problems-errors').getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(screen.getByTestId('spec-problems-errors'));
    expect(screen.queryByTestId('spec-problems-list')).toBeNull();
  });

  it('draws a row as its sentence and its line, and hands a pressed row’s place back', () => {
    const { onReveal } = strip([PLACED, WHOLE]);
    fireEvent.click(screen.getByTestId('spec-problems-errors'));
    const [placed, whole] = screen.getAllByTestId('spec-problem-row');
    expect(placed.tagName).toBe('BUTTON');
    expect(placed.textContent).toBe('Nested mappings are not allowed at line 2, column 10:Line 2');
    expect(whole.tagName).toBe('DIV');
    expect(whole.textContent).toBe('paths: nothing to convert');
    expect(screen.queryByTestId('spec-problem-rule')).toBeNull();
    fireEvent.click(placed);
    expect(onReveal).toHaveBeenCalledExactlyOnceWith(PLACED.place);
    fireEvent.click(whole);
    expect(onReveal).toHaveBeenCalledTimes(1);
  });

  it('draws the rule column once a rule found a problem: the rule’s name, and an empty cell for a reader’s row', () => {
    const { onReveal } = strip([WHOLE, OF_A_RULE]);
    fireEvent.click(screen.getByTestId('spec-problems-warnings'));
    const rules = screen.getAllByTestId('spec-problem-rule');
    expect(rules.map((cell) => cell.textContent)).toEqual(['', 'operation-operationId']);
    const [, ruled] = screen.getAllByTestId('spec-problem-row');
    expect(ruled.textContent).toBe('operation-operationIdOperation must have "operationId".Line 4');
    fireEvent.click(ruled);
    expect(onReveal).toHaveBeenCalledExactlyOnceWith(OF_A_RULE.place);
  });

  it('closes the list with the last problem and keeps it closed when one comes back', () => {
    const { redraw } = strip([PLACED]);
    fireEvent.click(screen.getByTestId('spec-problems-errors'));
    expect(screen.getByTestId('spec-problems-list')).toBeTruthy();
    redraw([]);
    expect(screen.queryByTestId('spec-problems-list')).toBeNull();
    redraw([PLACED]);
    expect(screen.queryByTestId('spec-problems-list')).toBeNull();
    expect(screen.getByTestId('spec-problems-errors').getAttribute('aria-expanded')).toBe('false');
  });
});

describe('SpecProblemsStrip — what the rules say', () => {
  const ran = (leftOut = 0, rulesFile: RulesFileStanding = { kind: 'none' }): SpecRulesStanding => ({
    kind: 'ran',
    format: 'openapi',
    problems: [],
    leftOut,
    rulesFile,
  });

  it('says nothing where there is nothing to say, and nothing before the first read', () => {
    const { redraw } = strip([]);
    expect(screen.queryByTestId('spec-rules-line')).toBeNull();
    redraw(null, ran());
    expect(screen.queryByTestId('spec-rules-line')).toBeNull();
  });

  it('names the rules that checked the text, beside the clean line or the counts', () => {
    const { redraw } = strip([], ran());
    expect(screen.getByTestId('spec-problems-clean')).toBeTruthy();
    expect(screen.getByTestId('spec-rules-line').textContent).toBe('OpenAPI rules, built in');
    redraw([OF_A_RULE], {
      kind: 'ran',
      format: 'asyncapi',
      problems: [OF_A_RULE],
      leftOut: 0,
      rulesFile: { kind: 'none' },
    });
    expect(screen.getByTestId('spec-problems-warnings').textContent).toBe('1 warning');
    expect(screen.getByTestId('spec-rules-line').textContent).toBe('AsyncAPI rules, built in');
    expect(screen.queryByTestId('spec-rules-again')).toBeNull();
  });

  it('says the rules came from the rules file where the workspace’s own checked the text', () => {
    strip([], ran(0, { kind: 'read' }));
    expect(screen.getByTestId('spec-rules-sentence').textContent).toBe(
      'OpenAPI rules, from this workspace’s spec rules',
    );
    expect(screen.getByTestId('spec-problems-clean')).toBeTruthy();
    expect(screen.queryByTestId('spec-rules-again')).toBeNull();
  });

  it('says the built-in rules checked the text where the rules file was not used, whatever the reasons', () => {
    const refused: RulesFileStanding = {
      kind: 'refused',
      refusals: [
        { reason: 'unknown-function', about: 'houseCheck', line: 4 },
        { reason: 'unknown-key', about: 'functions', line: 0 },
      ],
    };
    strip([OF_A_RULE], ran(0, refused));
    expect(screen.getByTestId('spec-rules-sentence').textContent).toBe(
      'OpenAPI rules, built in: this workspace’s spec rules were not used',
    );
    expect(screen.getByTestId('spec-problems-warnings').textContent).toBe('1 warning');
    expect(screen.queryByTestId('spec-rules-again')).toBeNull();
  });

  it('makes a sentence that names the rules file the press that opens its tab, where a shell hands the way there', () => {
    const openRulesFile = vi.fn();
    const drawn = (rulesFile: RulesFileStanding) =>
      render(
        <OpenRulesFileProvider openRulesFile={openRulesFile}>
          <SpecProblemsStrip problems={[]} rules={ran(0, rulesFile)} onCheckAgain={vi.fn()} onReveal={vi.fn()} />
        </OpenRulesFileProvider>,
      );

    const read = drawn({ kind: 'read' });
    expect(screen.getByTestId('spec-rules-sentence').tagName).toBe('BUTTON');
    expect(screen.getByTestId('spec-rules-sentence').textContent).toBe(
      'OpenAPI rules, from this workspace’s spec rules',
    );
    fireEvent.click(screen.getByTestId('spec-rules-sentence'));
    expect(openRulesFile).toHaveBeenCalledTimes(1);
    read.unmount();

    const refused = drawn({ kind: 'refused', refusals: [{ reason: 'unknown-key', about: 'functions', line: 0 }] });
    expect(screen.getByTestId('spec-rules-sentence').textContent).toBe(
      'OpenAPI rules, built in: this workspace’s spec rules were not used',
    );
    fireEvent.click(screen.getByTestId('spec-rules-sentence'));
    expect(openRulesFile).toHaveBeenCalledTimes(2);
    refused.unmount();

    // The built-in rules name no rules file: their sentence opens nothing.
    drawn({ kind: 'none' });
    expect(screen.getByTestId('spec-rules-sentence').tagName).toBe('SPAN');
    fireEvent.click(screen.getByTestId('spec-rules-sentence'));
    expect(openRulesFile).toHaveBeenCalledTimes(2);
  });

  it('says the same sentence as plain text where no shell hands the way', () => {
    strip([], ran(0, { kind: 'read' }));
    expect(screen.getByTestId('spec-rules-sentence').tagName).toBe('SPAN');
  });

  it('says how many findings are not listed', () => {
    const { redraw } = strip([OF_A_RULE], ran(1));
    expect(screen.getByTestId('spec-rules-left-out').textContent).toBe('1 more finding not listed');
    redraw([OF_A_RULE], ran(13002));
    expect(screen.getByTestId('spec-rules-left-out').textContent).toBe('13002 more findings not listed');
  });

  it('says where the rules run on a browser that runs none', () => {
    strip([], { kind: 'elsewhere', format: 'openapi' });
    expect(screen.getByTestId('spec-rules-line').textContent).toBe('The OpenAPI rules run in Chrome and Edge');
    expect(screen.getByTestId('spec-problems-clean')).toBeTruthy();
    expect(screen.queryByTestId('spec-rules-again')).toBeNull();
  });

  it('does not call a text clean while the rules have not answered', () => {
    const { redraw } = strip([], { kind: 'pending' });
    expect(screen.queryByTestId('spec-problems-clean')).toBeNull();
    expect(screen.queryByTestId('spec-rules-line')).toBeNull();
    redraw([], ran());
    expect(screen.getByTestId('spec-problems-clean')).toBeTruthy();
  });

  it('says the rules did not finish, and the press asks again', () => {
    const { onCheckAgain, redraw } = strip([], { kind: 'gave-up' });
    expect(screen.queryByTestId('spec-problems-clean')).toBeNull();
    expect(screen.getByTestId('spec-rules-sentence').textContent).toBe('The rules did not finish on this text');
    fireEvent.click(screen.getByTestId('spec-rules-again'));
    expect(onCheckAgain).toHaveBeenCalledTimes(1);
    redraw([], { kind: 'asked-again' });
    expect(screen.getByTestId('spec-rules-line').textContent).toBe('Checking the rules…');
    expect(screen.queryByTestId('spec-rules-again')).toBeNull();
    expect(screen.queryByTestId('spec-problems-clean')).toBeNull();
  });

  it('says why the rules could not run, in the first line of the reason, with the same press', () => {
    const { onCheckAgain } = strip([PLACED], { kind: 'failed', error: 'The room did not load.\n  at frame 3' });
    expect(screen.getByTestId('spec-rules-sentence').textContent).toBe(
      'The rules could not run: The room did not load.',
    );
    expect(screen.getByTestId('spec-problems-errors').textContent).toBe('1 error');
    fireEvent.click(screen.getByTestId('spec-rules-again'));
    expect(onCheckAgain).toHaveBeenCalledTimes(1);
  });
});
