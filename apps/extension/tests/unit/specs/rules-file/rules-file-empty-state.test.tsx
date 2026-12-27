// @vitest-environment jsdom
/**
 * RulesFileEmptyState — the rules' tab where the workspace has no rules
 * file.
 *
 * Pins:
 *   - beside the rows stands the text a row would start: the first row's
 *     while the pointer and the keyboard are on none, the pointed or the
 *     focused row's while they are on one, headed by that row's name;
 *   - the lines a row switches on are marked, and the first row marks
 *     none;
 *   - a press hands the row's own text on;
 *   - a tab too narrow for the rows and the text side by side shows the
 *     rows alone;
 *   - a person who may not start a rules file reads what the rules are,
 *     with no row and no text.
 */

import RulesFileEmptyState from '@openheaders/ui/workbench/components/specs/rules-file/RulesFileEmptyState';
import {
  RULES_FILE_STARTS,
  rulesFileStarter,
} from '@openheaders/ui/workbench/components/specs/rules-file/rules-file-starter';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '../../../helpers/resize-observer';

/** The tab as wide as said: jsdom lays nothing out, so the width is told. */
function inATab(widthPx: number, mayStart = true) {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, widthPx, 600));
  const onStart = vi.fn<(text: string) => void>();
  render(<RulesFileEmptyState mayStart={mayStart} onStart={onStart} />);
  return { onStart };
}

const row = (start: (typeof RULES_FILE_STARTS)[number]): HTMLElement => screen.getByTestId(`rules-file-start-${start}`);
const previewOf = (): string => screen.getByTestId('rules-file-start-preview-of').textContent ?? '';
const previewText = (): string =>
  [...screen.getByTestId('rules-file-start-preview').querySelectorAll('pre > div')]
    .map((line) => line.textContent)
    .join('\n');
const markedLines = (): string[] =>
  [...screen.getByTestId('rules-file-start-preview').querySelectorAll('pre > div[data-on="true"]')].map((line) =>
    (line.textContent ?? '').trim(),
  );

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('the start page — the text beside the rows', () => {
  it('reads the first row’s text while the pointer is on no row, with no line marked', () => {
    inATab(1000);
    expect(previewOf()).toBe('Start from the built-in rules');
    expect(`${previewText()}\n`).toBe(rulesFileStarter('built-in'));
    expect(markedLines()).toEqual([]);
  });

  it('follows the pointer to a row, marks the lines that row switches on, and goes back when it leaves the rows', () => {
    inATab(1000);
    fireEvent.mouseEnter(row('regrade'));
    expect(previewOf()).toBe('Turn a rule off, or make one an error');
    expect(`${previewText()}\n`).toBe(rulesFileStarter('regrade'));
    expect(markedLines()).toEqual(['info-contact: off', 'operation-description: error']);

    fireEvent.mouseEnter(row('own-rule'));
    expect(previewOf()).toBe('Write a rule of your own');
    expect(markedLines()[0]).toBe('api-owner:');

    fireEvent.mouseLeave(row('own-rule').parentElement as HTMLElement);
    expect(previewOf()).toBe('Start from the built-in rules');
  });

  it('follows the keyboard’s focus as it follows the pointer', () => {
    inATab(1000);
    fireEvent.focus(row('own-rule'));
    expect(`${previewText()}\n`).toBe(rulesFileStarter('own-rule'));
  });

  it('hands a pressed row’s own text on', () => {
    const { onStart } = inATab(1000);
    for (const start of RULES_FILE_STARTS) fireEvent.click(row(start));
    expect(onStart.mock.calls.map(([text]) => text)).toEqual(RULES_FILE_STARTS.map(rulesFileStarter));
  });
});

describe('the start page — where there is no room, and for who may not start', () => {
  it('shows the rows alone in a tab too narrow for the rows and the text side by side', () => {
    inATab(580);
    expect(RULES_FILE_STARTS.map((start) => row(start).tagName)).toEqual(['BUTTON', 'BUTTON', 'BUTTON']);
    expect(screen.queryByTestId('rules-file-start-preview')).toBeNull();
  });

  it('says what the rules are to a person who may not start a rules file, with no row and no text', () => {
    inATab(1000, false);
    expect(screen.getByTestId('rules-file-empty-title').textContent).toBe('No spec rules yet');
    expect(screen.getByTestId('rules-file-empty').querySelector('button')).toBeNull();
    expect(screen.queryByTestId('rules-file-start-preview')).toBeNull();
  });
});
