// @vitest-environment jsdom
/**
 * A text's problems in its editor — nothing is drawn before the tab
 * hands its editor over or before the first read; then the problems are
 * underlined, drawn again when they change and cleared when the tab
 * goes; a pressed row puts the caret on its problem's place, shows it
 * and gives the text the focus.
 */

import type { SpecProblem } from '@openheaders/ui/workbench/components/specs/problems/spec-problem';
import { specProblemPlace } from '@openheaders/ui/workbench/components/specs/problems/spec-problem';
import {
  SPEC_PROBLEM_MARKER_OWNER,
  type SpecProblemMarkerHost,
  type SpecProblemMarkerModel,
} from '@openheaders/ui/workbench/components/specs/problems/spec-problem-markers';
import {
  type ProblemsEditor,
  useProblemsInText,
} from '@openheaders/ui/workbench/components/specs/problems/use-problems-in-text';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const TEXT = 'rules:\n  owner-is-named:\n    then:\n      function: checkOwner\n';

function makeModel(text: string): SpecProblemMarkerModel {
  return {
    getPositionAt: (offset) => {
      const before = text.slice(0, Math.min(offset, text.length)).split('\n');
      return { lineNumber: before.length, column: before[before.length - 1].length + 1 };
    },
    getLineMaxColumn: (lineNumber) => (text.split('\n')[lineNumber - 1] ?? '').length + 1,
    getLineFirstNonWhitespaceColumn: (lineNumber) => (text.split('\n')[lineNumber - 1] ?? '').search(/\S/) + 1,
    getLanguageId: () => 'yaml',
    isDisposed: () => false,
  };
}

function makeEditor(model: SpecProblemMarkerModel | null = makeModel(TEXT)) {
  const editor = {
    getModel: () => model,
    setPosition: vi.fn<ProblemsEditor['setPosition']>(),
    revealPositionInCenterIfOutsideViewport: vi.fn<ProblemsEditor['revealPositionInCenterIfOutsideViewport']>(),
    focus: vi.fn<ProblemsEditor['focus']>(),
  } satisfies ProblemsEditor;
  return editor;
}

function makeHost() {
  const drawn: Array<{ owner: string; messages: string[] }> = [];
  const host: SpecProblemMarkerHost = {
    editor: {
      setModelMarkers: (_model, owner, markers) =>
        drawn.push({ owner, messages: markers.map((marker) => marker.message) }),
    },
    MarkerSeverity: { Error: 8, Warning: 4, Info: 2, Hint: 1 },
  };
  return { host, drawn };
}

const UNKNOWN_FUNCTION: SpecProblem = {
  severity: 'error',
  source: 'document',
  message: '“checkOwner” is not one of the rules’ functions',
  place: specProblemPlace(TEXT, 41, 61),
};
const NOT_A_RULES_FILE: SpecProblem = {
  severity: 'error',
  source: 'document',
  message: 'This is not a rules file: it holds neither rules nor extends',
  place: specProblemPlace(TEXT, 0, 6),
};

function mount(initial: readonly SpecProblem[] | null) {
  return renderHook(({ problems }: { problems: readonly SpecProblem[] | null }) => useProblemsInText(problems), {
    initialProps: { problems: initial },
  });
}

afterEach(cleanup);

describe('useProblemsInText', () => {
  it('draws nothing before the tab hands its editor over, then underlines the problems', () => {
    const { host, drawn } = makeHost();
    const { result } = mount([UNKNOWN_FUNCTION]);
    expect(drawn).toEqual([]);
    act(() => result.current.attach(makeEditor(), host));
    expect(drawn).toEqual([{ owner: SPEC_PROBLEM_MARKER_OWNER, messages: [UNKNOWN_FUNCTION.message] }]);
  });

  it('draws nothing before the first read', () => {
    const { host, drawn } = makeHost();
    const { result } = mount(null);
    act(() => result.current.attach(makeEditor(), host));
    expect(drawn).toEqual([]);
  });

  it('draws the problems again when they change, and clears them when the tab goes', () => {
    const { host, drawn } = makeHost();
    const { result, rerender, unmount } = mount([UNKNOWN_FUNCTION]);
    act(() => result.current.attach(makeEditor(), host));
    rerender({ problems: [NOT_A_RULES_FILE] });
    expect(drawn.map((each) => each.messages)).toEqual([[UNKNOWN_FUNCTION.message], [], [NOT_A_RULES_FILE.message]]);
    unmount();
    expect(drawn.at(-1)).toEqual({ owner: SPEC_PROBLEM_MARKER_OWNER, messages: [] });
  });

  it('keeps its two functions while the tab stands', () => {
    const { result, rerender } = mount([UNKNOWN_FUNCTION]);
    const first = result.current;
    rerender({ problems: [NOT_A_RULES_FILE] });
    expect(result.current.attach).toBe(first.attach);
    expect(result.current.reveal).toBe(first.reveal);
  });

  it('puts the caret on a pressed row’s place, shows it and gives the text the focus', () => {
    const { host } = makeHost();
    const editor = makeEditor();
    const { result } = mount([UNKNOWN_FUNCTION]);
    act(() => result.current.attach(editor, host));
    act(() => result.current.reveal(specProblemPlace(TEXT, 41, 61)));
    const place = { lineNumber: 4, column: 7 };
    expect(editor.setPosition).toHaveBeenCalledExactlyOnceWith(place);
    expect(editor.revealPositionInCenterIfOutsideViewport).toHaveBeenCalledExactlyOnceWith(place);
    expect(editor.focus).toHaveBeenCalledTimes(1);
  });

  it('moves nothing before an editor is handed over, or while it holds no text', () => {
    const { host } = makeHost();
    const { result } = mount([UNKNOWN_FUNCTION]);
    act(() => result.current.reveal(specProblemPlace(TEXT, 41, 61)));

    const empty = makeEditor(null);
    act(() => result.current.attach(empty, host));
    act(() => result.current.reveal(specProblemPlace(TEXT, 41, 61)));
    expect(empty.setPosition).not.toHaveBeenCalled();
    expect(empty.focus).not.toHaveBeenCalled();
  });
});
