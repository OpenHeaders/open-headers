/**
 * MiniBrowser — the browser drawn small: each window as a little window
 * with its tabs, a tab as its site's icon and its name.
 *
 * It draws what it is handed and reads nothing: the windows come from the
 * host's list (`useBrowserWindows`), the marks and every word from the card
 * that shows it, in its own catalog family. A tab's name is the page's own
 * text and is shown as text.
 *
 * A crowded window shrinks its tabs to their icons and counts the rest
 * (`tabsToDraw`); the active tab and a ringed one always keep their names.
 *
 * A tab is drawn to be read. Where the card gives it a press (`pressOf`) it
 * is a button that says what the press does.
 */

import { PushpinFilled } from '@ant-design/icons';
import type { BrowserTabView, BrowserWindowView } from '@openheaders/core/capabilities';
import type React from 'react';
import { TabIcon } from './TabIcon';
import { tabsToDraw } from './tabs-to-draw';
import './mini-browser.css';

/** Why a tab is ringed: the Inspect window is on it, Debug mode is attached to it, or paused on it. */
export type MiniBrowserRing = 'inspected' | 'attached' | 'paused';

/** What a press on a drawn tab does, in words, and the act. */
export interface MiniBrowserPress {
  readonly title: string;
  go(): void;
}

export interface MiniBrowserProps {
  windows: readonly BrowserWindowView[];
  /** A window's name, by its place among the windows, from one. */
  windowName(place: number): string;
  /** How many tabs a window has, in words. */
  tabCount(count: number): string;
  /** The window the person was last in, and the words that say so (`null` = none is marked). */
  front: { readonly windowId: number; readonly label: string } | null;
  /** The ring a tab is drawn with (`null` = none). */
  ringOf(tabId: number): MiniBrowserRing | null;
  /** Whether a tab carries a pin beside its name. */
  pinnedOf?(tabId: number): boolean;
  /** What a press on a tab does (`null` = it is only read). Without it no tab is pressed. */
  pressOf?(windowId: number, tab: BrowserTabView): MiniBrowserPress | null;
}

export function MiniBrowser({ windows, windowName, tabCount, front, ringOf, pinnedOf, pressOf }: MiniBrowserProps) {
  return (
    <div className="oh-mini-browser" data-testid="mini-browser">
      {windows.map((window, index) => {
        const { tabs, more } = tabsToDraw(window.tabs, (tabId) => ringOf(tabId) !== null);
        const inFront = front?.windowId === window.windowId;
        return (
          <div
            key={window.windowId}
            className="oh-mini-browser-window"
            data-front={inFront || undefined}
            data-testid="mini-browser-window"
          >
            <div className="oh-mini-browser-head">
              <span className="oh-mini-browser-lights" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              <span>{windowName(index + 1)}</span>
              <span className="oh-mini-browser-count">{tabCount(window.tabs.length)}</span>
              {inFront && <span className="oh-mini-browser-front">{front.label}</span>}
            </div>
            <div className="oh-mini-browser-tabs">
              {tabs.map(({ tab, named }) => {
                const press = pressOf?.(window.windowId, tab) ?? null;
                const marks = {
                  className: 'oh-mini-browser-tab',
                  'data-named': named || undefined,
                  'data-active': tab.active || undefined,
                  'data-ring': ringOf(tab.tabId) ?? undefined,
                  'data-testid': 'mini-browser-tab',
                };
                const face: React.ReactNode = (
                  <>
                    <TabIcon url={tab.iconUrl} />
                    {named && pinnedOf?.(tab.tabId) && <PushpinFilled className="oh-mini-browser-pin" />}
                    {named && <span className="oh-mini-browser-tab-name">{tab.title}</span>}
                  </>
                );
                return press ? (
                  <button key={tab.tabId} type="button" {...marks} title={press.title} onClick={press.go}>
                    {face}
                  </button>
                ) : (
                  <span key={tab.tabId} {...marks} title={named ? undefined : tab.title}>
                    {face}
                  </span>
                );
              })}
              {more > 0 && (
                <span className="oh-mini-browser-more" data-testid="mini-browser-more">
                  +{more}
                </span>
              )}
            </div>
            <div className="oh-mini-browser-page" aria-hidden="true" />
          </div>
        );
      })}
    </div>
  );
}

/** What the drawing's marks mean, under it: each mark beside its words. */
export function MiniBrowserLegend({ marks }: { marks: readonly (readonly ['active' | MiniBrowserRing, string])[] }) {
  return (
    <div className="oh-mini-browser-legend">
      {marks.map(([mark, words]) => (
        <span key={mark}>
          <i className="oh-mini-browser-key" data-mark={mark} aria-hidden="true" />
          {words}
        </span>
      ))}
    </div>
  );
}
