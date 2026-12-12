// @vitest-environment jsdom
/**
 * The window's choices — what a person set in the panel's tools, held above
 * the part that is mounted again for each tab.
 *
 * A choice set under the holder is read as it was left by a reader mounted
 * in the place of the one that set it; it is one for the window, whoever
 * reads it; a change draws its own readers again and no other choice's;
 * with no holder it is a state of its reader's own, gone with it.
 */

import { DEFAULT_FILTER_CONFIG } from '@openheaders/ui/panel/data/filter-engine';
import { useSearchSession } from '@openheaders/ui/panel/data/search/use-search-session';
import { DEFAULT_TEXT_MATCH_CONFIG } from '@openheaders/ui/panel/data/text-match';
import { usePanelUiState } from '@openheaders/ui/panel/data/use-panel-ui-state';
import { useWindowViewChoice, WindowViewChoicesProvider } from '@openheaders/ui/panel/data/window-view-choices';
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { HeldChoicesByName, heldChoices, NOTHING_SET } from '../helpers/held-window-choices';

afterEach(cleanup);

const draws = { line: 0, shown: 0 };

/** A tool's filter line. */
function Line({ tab }: { tab: string }) {
  const [line, setLine] = useWindowViewChoice('networkUrlFilter', '');
  draws.line += 1;
  return <input aria-label={`line of ${tab}`} value={line} onChange={(event) => setLine(event.target.value)} />;
}

/** A tool's switch. */
function Shown() {
  const [shown, setShown] = useWindowViewChoice('networkFilterShown', true);
  draws.shown += 1;
  return (
    <button type="button" onClick={() => setShown((before) => !before)}>
      {shown ? 'shown' : 'hidden'}
    </button>
  );
}

/** The panel's content, mounted again for each tab. */
const onTab = (tab: string, children: ReactNode = null) => (
  <WindowViewChoicesProvider>
    <div key={tab}>
      <Line tab={tab} />
      {children}
    </div>
  </WindowViewChoicesProvider>
);

const line = (tab: string): HTMLInputElement => screen.getByLabelText(`line of ${tab}`) as HTMLInputElement;

describe('under the holder', () => {
  it('a choice reads as its initial value until it is set', () => {
    render(onTab('first', <Shown />));
    expect(line('first').value).toBe('');
    expect(screen.getByRole('button').textContent).toBe('shown');
  });

  it('is read as it was left by the reader mounted in its place for another tab', () => {
    const view = render(onTab('first'));
    const first = line('first');
    fireEvent.change(first, { target: { value: 'status:500' } });
    expect(first.value).toBe('status:500');

    view.rerender(onTab('second'));
    expect(first.isConnected).toBe(false);
    expect(line('second').value).toBe('status:500');

    fireEvent.change(line('second'), { target: { value: '' } });
    view.rerender(onTab('first'));
    expect(line('first').value).toBe('');
  });

  it('is one for the window: two readers of a choice read the same, and both are drawn at a change', () => {
    render(
      <WindowViewChoicesProvider>
        <Line tab="toolbar" />
        <Line tab="menu" />
      </WindowViewChoicesProvider>,
    );
    fireEvent.change(line('toolbar'), { target: { value: 'api' } });
    expect(line('menu').value).toBe('api');
  });

  it('takes the next value from the one before', () => {
    render(onTab('first', <Shown />));
    fireEvent.click(screen.getByRole('button'));
    expect(screen.getByRole('button').textContent).toBe('hidden');
    fireEvent.click(screen.getByRole('button'));
    expect(screen.getByRole('button').textContent).toBe('shown');
  });

  it('draws the readers of the choice that changed, and no other choice’s', () => {
    render(onTab('first', <Shown />));
    const before = { ...draws };

    fireEvent.change(line('first'), { target: { value: 'a' } });
    expect(draws.line).toBe(before.line + 1);
    expect(draws.shown).toBe(before.shown);

    fireEvent.click(screen.getByRole('button'));
    expect(draws.shown).toBe(before.shown + 1);
    expect(draws.line).toBe(before.line + 1);
  });

  it('draws no one where a choice is set to what it is', () => {
    const { result } = renderHook(() => useWindowViewChoice('networkFilterConfig', DEFAULT_FILTER_CONFIG), {
      wrapper: WindowViewChoicesProvider,
    });
    const [, set] = result.current;
    const before = result.current;

    act(() => set((config) => config));
    expect(result.current).toBe(before);

    act(() => set((config) => ({ ...config, matchCase: true })));
    expect(result.current[0]).toEqual({ ...DEFAULT_FILTER_CONFIG, matchCase: true });
    expect(result.current[1]).toBe(set);
  });

  it('keeps Preserve log as it was set for the tab the panel moves to', () => {
    const Toolbar = () => {
      const ui = usePanelUiState({ resettables: [] });
      return (
        <button type="button" onClick={() => ui.setPreserveLog(!ui.preserveLog)}>
          {ui.preserveLog ? 'kept' : 'cleared'}
        </button>
      );
    };
    const on = (tab: string) => (
      <WindowViewChoicesProvider>
        <HeldChoicesByName />
        <Toolbar key={tab} />
      </WindowViewChoicesProvider>
    );
    const view = render(on('first'));
    expect(screen.getByRole('button').textContent).toBe('kept');
    fireEvent.click(screen.getByRole('button'));
    // Kept under its own name: no other tick of the window is turned with it.
    expect(heldChoices()).toEqual({ ...NOTHING_SET, ticks: { ...NOTHING_SET.ticks, preserveLog: false } });

    view.rerender(on('second'));
    expect(screen.getByRole('button').textContent).toBe('cleared');
  });

  it('keeps the recorder as it was left, with the windows it recorded, for the tab the panel moves to', () => {
    let t = 1000;
    const now = () => t;
    const Toolbar = () => {
      const ui = usePanelUiState({ resettables: [], now });
      return (
        <button
          type="button"
          title={JSON.stringify(ui.recordingWindows)}
          onClick={() => ui.setRecording(!ui.recording)}
        >
          {ui.recording ? 'recording' : 'stopped'}
        </button>
      );
    };
    const on = (tab: string) => (
      <WindowViewChoicesProvider>
        <Toolbar key={tab} />
      </WindowViewChoicesProvider>
    );
    const windows = (): unknown => JSON.parse(screen.getByRole('button').title);
    const view = render(on('first'));
    expect(screen.getByRole('button').textContent).toBe('recording');
    fireEvent.click(screen.getByRole('button'));
    expect(windows()).toEqual([{ startMs: 0, endMs: 1000 }]);

    // Stopped on the next tab, and what the first tab recorded is still inside a window.
    view.rerender(on('second'));
    expect(screen.getByRole('button').textContent).toBe('stopped');
    expect(windows()).toEqual([{ startMs: 0, endMs: 1000 }]);

    // Started there, it records from then on — on the first tab too.
    t = 2000;
    fireEvent.click(screen.getByRole('button'));
    view.rerender(on('first'));
    expect(screen.getByRole('button').textContent).toBe('recording');
    expect(windows()).toEqual([
      { startMs: 0, endMs: 1000 },
      { startMs: 2000, endMs: null },
    ]);
  });

  it('keeps the Search tool’s line, switches and sources for the tab the panel moves to', () => {
    const NO_ROWS = [] as const;
    const Search = () => {
      const session = useSearchSession(NO_ROWS);
      return (
        <>
          <input
            aria-label="search line"
            value={session.draftQuery}
            onChange={(event) => session.setDraftQuery(event.target.value)}
          />
          <button type="button" onClick={() => session.toggleDraftSource('console')}>
            {session.draftSources.join(' ')}
          </button>
          <button type="button" onClick={() => session.setDraftConfig({ ...session.draftConfig, matchCase: true })}>
            {session.draftConfig.matchCase ? 'case' : 'any case'}
          </button>
        </>
      );
    };
    const on = (tab: string) => (
      <WindowViewChoicesProvider>
        <HeldChoicesByName />
        <Search key={tab} />
      </WindowViewChoicesProvider>
    );
    const view = render(on('first'));
    fireEvent.change(screen.getByLabelText('search line'), { target: { value: 'John Doe' } });
    fireEvent.click(screen.getByText('network storage console'));
    fireEvent.click(screen.getByText('any case'));
    // Kept under the Search tool's own names: no other tool's line or switches read them.
    expect(heldChoices()).toEqual({
      ...NOTHING_SET,
      lines: { ...NOTHING_SET.lines, search: 'John Doe' },
      switches: { ...NOTHING_SET.switches, search: { ...DEFAULT_TEXT_MATCH_CONFIG, matchCase: true } },
    });

    view.rerender(on('second'));
    expect((screen.getByLabelText('search line') as HTMLInputElement).value).toBe('John Doe');
    expect(screen.getByText('network storage')).toBeTruthy();
    expect(screen.getByText('case')).toBeTruthy();
  });
});

describe('with no holder', () => {
  it('is a state of its reader’s own: set, read, and gone with the reader', () => {
    const alone = (tab: string) => (
      <div key={tab}>
        <Line tab={tab} />
      </div>
    );
    const view = render(alone('first'));
    fireEvent.change(line('first'), { target: { value: 'status:500' } });
    expect(line('first').value).toBe('status:500');

    view.rerender(alone('second'));
    expect(line('second').value).toBe('');
  });

  it('two holders hold two windows’ choices', () => {
    render(
      <>
        <WindowViewChoicesProvider>
          <Line tab="one window" />
        </WindowViewChoicesProvider>
        <WindowViewChoicesProvider>
          <Line tab="another" />
        </WindowViewChoicesProvider>
      </>,
    );
    fireEvent.change(line('one window'), { target: { value: 'api' } });
    expect(line('another').value).toBe('');
  });
});
