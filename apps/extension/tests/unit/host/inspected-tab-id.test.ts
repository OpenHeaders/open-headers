import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  INSPECTED_TAB_PARAM,
  inspectedTabId,
  moveInspectedTabId,
  observeInspectedTabId,
} from '@/host/inspected-tab-id';
import { chrome as chromeMock } from '../../__mocks__/chrome';

function stubDevtoolsTabId(tabId: number | undefined): void {
  vi.stubGlobal('chrome', { ...chromeMock, devtools: { inspectedWindow: { tabId } } });
}

function setPanelSearch(search: string): void {
  window.history.replaceState(null, '', `/panel.html${search}`);
}

describe('inspectedTabId', () => {
  afterEach(() => {
    vi.stubGlobal('chrome', chromeMock);
    setPanelSearch('');
  });

  it('is null when nothing names a tab', () => {
    expect(inspectedTabId()).toBeNull();
  });

  it("reads the host's own id inside a DevTools window", () => {
    stubDevtoolsTabId(42);
    expect(inspectedTabId()).toBe(42);
  });

  it("keeps the host's own id over the one on the URL", () => {
    stubDevtoolsTabId(42);
    setPanelSearch(`?${INSPECTED_TAB_PARAM}=7`);
    expect(inspectedTabId()).toBe(42);
  });

  it('takes the id on the URL when the host answers -1 in the panel frame', () => {
    stubDevtoolsTabId(-1);
    setPanelSearch(`?${INSPECTED_TAB_PARAM}=8531`);
    expect(inspectedTabId()).toBe(8531);
  });

  it('is null when the host answers -1 and the URL carries no id', () => {
    stubDevtoolsTabId(-1);
    expect(inspectedTabId()).toBeNull();
  });

  it('takes the id on the URL in a panel page loaded outside DevTools', () => {
    setPanelSearch(`?${INSPECTED_TAB_PARAM}=12`);
    expect(inspectedTabId()).toBe(12);
  });

  it.each(['-1', '1.5', 'abc'])('refuses %j on the URL', (raw) => {
    setPanelSearch(`?${INSPECTED_TAB_PARAM}=${raw}`);
    expect(inspectedTabId()).toBeNull();
  });
});

describe('moveInspectedTabId', () => {
  afterEach(() => {
    vi.stubGlobal('chrome', chromeMock);
    setPanelSearch('');
  });

  it('points a page in a window of its own at another tab, and says so', () => {
    setPanelSearch(`?${INSPECTED_TAB_PARAM}=12`);
    const heard: Array<number | null> = [];
    const stop = observeInspectedTabId(() => heard.push(inspectedTabId()));

    moveInspectedTabId(34);
    expect(inspectedTabId()).toBe(34);
    // The observer already reads the new tab when it hears.
    expect(heard).toEqual([34]);
    stop();
  });

  it('moves the address, so a reload lands on the same tab', () => {
    setPanelSearch(`?${INSPECTED_TAB_PARAM}=12`);
    moveInspectedTabId(34);
    expect(window.location.pathname + window.location.search).toBe(`/panel.html?${INSPECTED_TAB_PARAM}=34`);
  });

  it('adds no entry to the page history', () => {
    setPanelSearch(`?${INSPECTED_TAB_PARAM}=12`);
    const before = window.history.length;
    moveInspectedTabId(34);
    expect(window.history.length).toBe(before);
  });

  it('says nothing for the tab the page is already on', () => {
    setPanelSearch(`?${INSPECTED_TAB_PARAM}=12`);
    const onChange = vi.fn();
    const stop = observeInspectedTabId(onChange);

    moveInspectedTabId(12);
    expect(onChange).not.toHaveBeenCalled();
    stop();
  });

  it('does nothing inside a DevTools window, whose tab is its own', () => {
    stubDevtoolsTabId(-1);
    setPanelSearch(`?${INSPECTED_TAB_PARAM}=12`);
    const onChange = vi.fn();
    const stop = observeInspectedTabId(onChange);

    moveInspectedTabId(34);
    expect(inspectedTabId()).toBe(12);
    expect(onChange).not.toHaveBeenCalled();
    stop();
  });

  it('stops telling an observer that left', () => {
    setPanelSearch(`?${INSPECTED_TAB_PARAM}=12`);
    const stayed = vi.fn();
    const left = vi.fn();
    const stopStayed = observeInspectedTabId(stayed);
    observeInspectedTabId(left)();

    moveInspectedTabId(34);
    expect(stayed).toHaveBeenCalledTimes(1);
    expect(left).not.toHaveBeenCalled();
    stopStayed();
  });
});
