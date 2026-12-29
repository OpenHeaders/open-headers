// @vitest-environment jsdom
/**
 * "Add rule" in the row above the rules' text (`RulesFileAddRule`, drawn
 * by `RulesFileEditor`), over an editor that keeps its own text and says
 * what was asked of it.
 *
 * Pins:
 *   - the press leads the row's buttons and opens on the choices the
 *     text takes: all three over a start's text, a rule of the
 *     workspace's own alone over a text that extends no set;
 *   - a pick writes its example as one edit between two undo stops, the
 *     rule's name left selected, then brings it in view and gives the
 *     text the focus;
 *   - over a text that takes none the press stands greyed and opens
 *     nothing;
 *   - what it lists follows the text after the typing pause, not at each
 *     key;
 *   - a pick is planned off the text the editor holds: a choice that
 *     text takes no longer writes nothing.
 */

import type { RulesFileCheckStanding } from '@openheaders/ui/workbench/components/specs/rules-file/rules-file-check-standing';
import { rulesFileStarter } from '@openheaders/ui/workbench/components/specs/rules-file/rules-file-starter';
import { TEXT_PAUSE_MS } from '@openheaders/ui/workbench/components/specs/text-pause';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../../../helpers/resize-observer';

// The Editor menu reads its settings through the registry the schema barrel fills.
import '@openheaders/ui/workbench/settings/schema';

interface Place {
  lineNumber: number;
  column: number;
}

class Stretch {
  constructor(
    readonly startLineNumber: number,
    readonly startColumn: number,
    readonly endLineNumber: number,
    readonly endColumn: number,
  ) {}
}

/** The editor's own text, what was asked of it in order, and the stretch it was left selecting. */
let held = '';
let asked: string[] = [];
let selected: string | null = null;

function placeAt(offset: number): Place {
  const before = held.slice(0, offset).split('\n');
  return { lineNumber: before.length, column: before[before.length - 1].length + 1 };
}

function offsetAt(lineNumber: number, column: number): number {
  const lines = held.split('\n');
  return lines.slice(0, lineNumber - 1).reduce((sum, line) => sum + line.length + 1, 0) + column - 1;
}

const model = {
  getValue: () => held,
  getPositionAt: placeAt,
  getLineMaxColumn: () => 1,
  getLineFirstNonWhitespaceColumn: () => 1,
  getLanguageId: () => 'yaml',
  isDisposed: () => false,
};

const editor = {
  getModel: () => model,
  pushUndoStop: () => {
    asked.push('undo stop');
  },
  executeEdits: (source: string, edits: ReadonlyArray<{ range: Stretch; text: string }>) => {
    for (const { range, text } of edits) {
      const at = offsetAt(range.startLineNumber, range.startColumn);
      held = `${held.slice(0, at)}${text}${held.slice(at)}`;
    }
    asked.push(`edit by ${source}`);
  },
  setSelection: (stretch: Stretch) => {
    selected = held.slice(
      offsetAt(stretch.startLineNumber, stretch.startColumn),
      offsetAt(stretch.endLineNumber, stretch.endColumn),
    );
    asked.push('selection');
  },
  setPosition: () => undefined,
  revealPositionInCenterIfOutsideViewport: () => {
    asked.push('in view');
  },
  focus: () => {
    asked.push('focus');
  },
};

const monacoApi = {
  Range: Stretch,
  Selection: Stretch,
  editor: { setModelMarkers: () => undefined },
  MarkerSeverity: { Error: 8, Warning: 4, Info: 2, Hint: 1 },
};

// The text stands in a plain element here, not Monaco, whose language workers do not run under jsdom; the tab is
// handed the editor above at its mount.
vi.mock('@openheaders/ui/workbench/components/shared/CodeEditor', () => ({
  default: ({
    value,
    onEditorMount,
  }: {
    value?: string;
    onEditorMount?: (mounted: typeof editor, api: typeof monacoApi) => void;
  }) => {
    // biome-ignore lint/correctness/useExhaustiveDependencies: the editor mounts once
    useEffect(() => onEditorMount?.(editor, monacoApi), []);
    return <pre data-testid="code-editor">{value}</pre>;
  },
}));

const { default: RulesFileEditor } = await import(
  '@openheaders/ui/workbench/components/specs/rules-file/RulesFileEditor'
);

const NOTHING_SAID: RulesFileCheckStanding = { kind: 'none' };
const STARTED = rulesFileStarter('built-in');
const NO_SET = 'rules:\n  house-rule: off\n';
const IN_JSON = '{ "extends": "spectral:oas" }';

const OFF = 'Turn a built-in rule off';
const GRADE = 'Grade a built-in rule';
const OWN = 'A rule of your own';

const noop = (): void => undefined;
const drawn = (text: string) => (
  <RulesFileEditor text={text} onChange={noop} standing={NOTHING_SAID} onCheckAgain={noop} />
);

/** The tab over a text the editor holds too. */
function over(text: string) {
  held = text;
  const view = render(drawn(text));
  return { shows: (next: string) => view.rerender(drawn(next)) };
}

const press = (): HTMLButtonElement => screen.getByTestId('rules-file-add') as HTMLButtonElement;
const openChoices = (): HTMLElement[] => [
  ...document.querySelectorAll<HTMLElement>('.ant-dropdown:not(.ant-dropdown-hidden) .ant-dropdown-menu-item'),
];

/** The press pressed: the choices it opens on. */
async function choices(): Promise<HTMLElement[]> {
  fireEvent.click(press());
  return waitFor(() => {
    const open = openChoices();
    if (open.length === 0) throw new Error('the press opened nothing');
    return open;
  });
}

async function pick(label: string): Promise<void> {
  const choice = (await choices()).find((each) => each.textContent === label);
  if (choice === undefined) throw new Error(`no choice says ${label}`);
  fireEvent.click(choice);
}

beforeEach(() => {
  asked = [];
  selected = null;
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('Add rule', () => {
  it('leads the row’s buttons and opens on the three choices over a start’s text', async () => {
    over(STARTED);
    const buttons = screen.getByTestId('spec-toolbar-buttons').querySelectorAll('button');
    expect(buttons[0]).toBe(press());
    expect(press().textContent).toBe('Add rule');
    expect(press().disabled).toBe(false);
    expect((await choices()).map((each) => each.textContent)).toEqual([OFF, GRADE, OWN]);
  });

  it('opens on a rule of the workspace’s own alone over a text that extends no set', async () => {
    over(NO_SET);
    expect((await choices()).map((each) => each.textContent)).toEqual([OWN]);
  });

  it('writes a pick as one edit between two undo stops, its rule’s name selected, in view and focused', async () => {
    over(STARTED);
    await pick(GRADE);
    expect(asked).toEqual(['undo stop', 'edit by rules-file-add', 'undo stop', 'selection', 'in view', 'focus']);
    expect(held).toBe(STARTED.replace('rules:\n', 'rules:\n  operation-description: error\n'));
    expect(selected).toBe('operation-description');
  });

  it('stands greyed over a text that takes none, and opens nothing', () => {
    over(IN_JSON);
    expect(press().disabled).toBe(true);
    fireEvent.click(press());
    expect(openChoices()).toEqual([]);
    expect(asked).toEqual([]);
  });

  it('follows the text after the typing pause, not at each key', () => {
    vi.useFakeTimers();
    const { shows } = over(STARTED);
    shows(IN_JSON);
    act(() => {
      vi.advanceTimersByTime(TEXT_PAUSE_MS - 1);
    });
    expect(press().disabled).toBe(false);
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(press().disabled).toBe(true);
  });

  it('plans a pick off the text the editor holds: a choice that text takes no longer writes nothing', async () => {
    over(STARTED);
    // Typed since the press last read the text: the rule is under `rules` already.
    held = rulesFileStarter('regrade');
    await pick(OFF);
    expect(asked).toEqual([]);
    expect(held).toBe(rulesFileStarter('regrade'));
  });
});
