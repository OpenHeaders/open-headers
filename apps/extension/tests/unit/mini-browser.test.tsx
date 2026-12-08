/**
 * MiniBrowser — the browser drawn small: which tabs of a window are drawn
 * and which keep their names, and the drawing itself — each window with its
 * tabs, the window the person was last in marked, a tab ringed for one of
 * three reasons, a pin, a tab's name shown as text, and a tab that is a
 * button where the card gives it a press.
 */

import type { BrowserTabView, BrowserWindowView } from '@openheaders/core/capabilities';
import {
  CROWDED_LEAD_TABS,
  MiniBrowser,
  MiniBrowserLegend,
  type MiniBrowserPress,
  type MiniBrowserRing,
  NAMED_TABS_MAX,
  tabsToDraw,
} from '@openheaders/ui/shared/mini-browser';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const tabOf = (tabId: number, over: Partial<BrowserTabView> = {}): BrowserTabView => ({
  tabId,
  title: `Tab ${tabId}`,
  iconUrl: null,
  active: false,
  ...over,
});

/** A window's tabs, numbered from one, with one of them active. */
const tabsOf = (count: number, active: number): BrowserTabView[] =>
  Array.from({ length: count }, (_, index) => tabOf(index + 1, { active: index + 1 === active }));

const none = (): boolean => false;

afterEach(cleanup);

describe('the tabs of a window that are drawn', () => {
  it('are all of them, each with its name, while they are few', () => {
    const drawn = tabsToDraw(tabsOf(NAMED_TABS_MAX, 3), none);

    expect(drawn.more).toBe(0);
    expect(drawn.tabs.map(({ tab }) => tab.tabId)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(drawn.tabs.every(({ named }) => named)).toBe(true);
  });

  it('are, of a crowded window, its first tabs shrunk to their icons, with the rest counted', () => {
    const drawn = tabsToDraw(tabsOf(24, 2), none);

    expect(drawn.tabs.map(({ tab }) => tab.tabId)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(drawn.tabs).toHaveLength(CROWDED_LEAD_TABS);
    expect(drawn.more).toBe(14);
    expect(drawn.tabs.filter(({ named }) => named).map(({ tab }) => tab.tabId)).toEqual([2]);
  });

  it('always include a crowded window’s active tab and every marked one, with their names, in their order', () => {
    const drawn = tabsToDraw(tabsOf(24, 20), (tabId) => tabId === 15 || tabId === 3);

    expect(drawn.tabs.map(({ tab }) => tab.tabId)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 15, 20]);
    expect(drawn.tabs.filter(({ named }) => named).map(({ tab }) => tab.tabId)).toEqual([3, 15, 20]);
    expect(drawn.more).toBe(12);
  });

  it('count none when a window is one tab past few', () => {
    const drawn = tabsToDraw(tabsOf(NAMED_TABS_MAX + 1, 1), none);

    expect(drawn.tabs).toHaveLength(NAMED_TABS_MAX + 1);
    expect(drawn.more).toBe(0);
    expect(drawn.tabs.filter(({ named }) => named)).toHaveLength(1);
  });

  it('are none for a window with no tabs', () => {
    expect(tabsToDraw([], none)).toEqual({ tabs: [], more: 0 });
  });
});

describe('the drawing', () => {
  const WINDOWS: BrowserWindowView[] = [
    { windowId: 1, tabs: [tabOf(5, { title: 'Workspace' }), tabOf(7, { title: 'Dashboard', active: true })] },
    { windowId: 2, tabs: [tabOf(9, { title: 'Docs', active: true })] },
  ];

  function draw(
    windows: readonly BrowserWindowView[],
    options: { front?: number; ringed?: number } = {},
  ): HTMLElement[] {
    render(
      <MiniBrowser
        windows={windows}
        windowName={(place) => `Window ${place}`}
        tabCount={(count) => `${count} tabs`}
        front={options.front === undefined ? null : { windowId: options.front, label: 'last clicked into' }}
        ringOf={(tabId): MiniBrowserRing | null => (tabId === options.ringed ? 'inspected' : null)}
      />,
    );
    return screen.getAllByTestId('mini-browser-window');
  }

  const tabsIn = (window: HTMLElement): HTMLElement[] => [
    ...window.querySelectorAll<HTMLElement>('[data-testid="mini-browser-tab"]'),
  ];

  it('draws each window in its place, named by it, with its count and its tabs in order', () => {
    const [first, second] = draw(WINDOWS);

    expect(first.querySelector('.oh-mini-browser-head')?.textContent).toBe('Window 12 tabs');
    expect(second.querySelector('.oh-mini-browser-head')?.textContent).toBe('Window 21 tabs');
    expect(tabsIn(first).map((tab) => tab.textContent)).toEqual(['Workspace', 'Dashboard']);
    expect(tabsIn(second).map((tab) => tab.textContent)).toEqual(['Docs']);
  });

  it('marks each window’s active tab', () => {
    const [first, second] = draw(WINDOWS);

    expect(tabsIn(first).map((tab) => tab.dataset.active)).toEqual([undefined, 'true']);
    expect(tabsIn(second).map((tab) => tab.dataset.active)).toEqual(['true']);
  });

  it('marks the window the person was last in with the card’s words, and no other', () => {
    const [first, second] = draw(WINDOWS, { front: 2 });

    expect(first.dataset.front).toBeUndefined();
    expect(first.textContent).not.toContain('last clicked into');
    expect(second.dataset.front).toBe('true');
    expect(second.querySelector('.oh-mini-browser-front')?.textContent).toBe('last clicked into');
  });

  it('marks none when the window named is not among them', () => {
    const windows = draw(WINDOWS, { front: 77 });

    expect(windows.map((window) => window.dataset.front)).toEqual([undefined, undefined]);
  });

  it('rings the tab it is told to, and no other', () => {
    const [first, second] = draw(WINDOWS, { ringed: 5 });

    expect(tabsIn(first).map((tab) => tab.dataset.ring)).toEqual(['inspected', undefined]);
    expect(tabsIn(second).map((tab) => tab.dataset.ring)).toEqual([undefined]);
  });

  it('shows a tab’s site icon where it has one, and a globe where it has none', () => {
    const icon = 'chrome-extension://test-id/_favicon/?pageUrl=https%3A%2F%2Fapp.openheaders.io%2F&size=32';
    const [window] = draw([{ windowId: 1, tabs: [tabOf(5, { iconUrl: icon }), tabOf(7, { active: true })] }]);
    const [withIcon, without] = tabsIn(window);

    expect(withIcon.querySelector('img')?.getAttribute('src')).toBe(icon);
    expect(without.querySelector('img')).toBeNull();
    expect(without.querySelector('.anticon-global')).not.toBeNull();
  });

  it('shrinks a crowded window’s tabs to their icons, says each one’s name on hover, and counts the rest', () => {
    const [window] = draw([{ windowId: 1, tabs: tabsOf(24, 2) }], { ringed: 20 });
    const tabs = tabsIn(window);

    expect(tabs).toHaveLength(11);
    expect(tabs.filter((tab) => tab.dataset.named).map((tab) => tab.textContent)).toEqual(['Tab 2', 'Tab 20']);
    expect(tabs[0].textContent).toBe('');
    expect(tabs[0].getAttribute('title')).toBe('Tab 1');
    expect(tabs[1].getAttribute('title')).toBeNull();
    expect(screen.getByTestId('mini-browser-more').textContent).toBe('+13');
  });

  it('counts nothing for a window whose tabs are all drawn', () => {
    draw(WINDOWS);

    expect(screen.queryByTestId('mini-browser-more')).toBeNull();
  });

  it('shows a tab’s name as text, whatever it holds', () => {
    const [window] = draw([{ windowId: 1, tabs: [tabOf(5, { title: '<img src=x onerror=alert(1)>', active: true })] }]);

    expect(window.querySelector('img')).toBeNull();
    expect(tabsIn(window)[0].textContent).toBe('<img src=x onerror=alert(1)>');
  });
});

describe('the drawing’s other rings, its pin and its press', () => {
  const WINDOWS: BrowserWindowView[] = [
    { windowId: 1, tabs: [tabOf(5, { title: 'Workspace' }), tabOf(7, { title: 'Dashboard', active: true })] },
    { windowId: 2, tabs: [tabOf(9, { title: 'Docs', active: true })] },
  ];

  function draw(options: {
    rings?: Record<number, MiniBrowserRing>;
    pinned?: number[];
    pressOf?: (windowId: number, tab: BrowserTabView) => MiniBrowserPress | null;
  }): HTMLElement[] {
    render(
      <MiniBrowser
        windows={WINDOWS}
        windowName={(place) => `Window ${place}`}
        tabCount={(count) => `${count} tabs`}
        front={null}
        ringOf={(tabId) => options.rings?.[tabId] ?? null}
        pinnedOf={options.pinned ? (tabId) => options.pinned?.includes(tabId) ?? false : undefined}
        pressOf={options.pressOf}
      />,
    );
    return screen.getAllByTestId('mini-browser-tab');
  }

  it('rings a tab as attached or as paused, each its own way', () => {
    const tabs = draw({ rings: { 5: 'attached', 9: 'paused' } });

    expect(tabs.map((tab) => tab.dataset.ring)).toEqual(['attached', undefined, 'paused']);
  });

  it('shows a pin on the tabs it is told are pinned', () => {
    const tabs = draw({ pinned: [7] });

    expect(tabs.map((tab) => tab.querySelector('.oh-mini-browser-pin') !== null)).toEqual([false, true, false]);
  });

  it('draws every tab to be read where the card gives no press', () => {
    const tabs = draw({});

    expect(tabs.map((tab) => tab.tagName)).toEqual(['SPAN', 'SPAN', 'SPAN']);
  });

  it('makes a button of each tab the card gives a press, says what the press does, and does it', () => {
    const go = vi.fn();
    const pressOf = vi.fn((windowId: number, tab: BrowserTabView) =>
      tab.tabId === 7 ? null : { title: `Switch to ${tab.title}`, go: () => go(windowId, tab.tabId) },
    );
    const tabs = draw({ pressOf });

    expect(tabs.map((tab) => tab.tagName)).toEqual(['BUTTON', 'SPAN', 'BUTTON']);
    expect(tabs[2].getAttribute('title')).toBe('Switch to Docs');
    expect(tabs[2].getAttribute('type')).toBe('button');

    fireEvent.click(tabs[2]);
    expect(go).toHaveBeenCalledWith(2, 9);
  });
});

describe('the legend under the drawing', () => {
  it('shows each mark beside its words, in the order given', () => {
    render(
      <MiniBrowserLegend
        marks={[
          ['attached', 'attached'],
          ['paused', 'paused'],
          ['active', 'active in its window'],
        ]}
      />,
    );

    const legend = document.querySelector('.oh-mini-browser-legend');
    expect(
      [...(legend?.querySelectorAll<HTMLElement>('.oh-mini-browser-key') ?? [])].map((key) => key.dataset.mark),
    ).toEqual(['attached', 'paused', 'active']);
    expect(legend?.textContent).toBe('attachedpausedactive in its window');
  });
});
