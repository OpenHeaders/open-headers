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
 */

import type { BrowserWindowView } from '@openheaders/core/capabilities';
import { TabIcon } from './TabIcon';
import { tabsToDraw } from './tabs-to-draw';
import './mini-browser.css';

/** Why a tab is ringed: the Inspect window is on it. */
export type MiniBrowserRing = 'inspected';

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
}

export function MiniBrowser({ windows, windowName, tabCount, front, ringOf }: MiniBrowserProps) {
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
              {tabs.map(({ tab, named }) => (
                <span
                  key={tab.tabId}
                  className="oh-mini-browser-tab"
                  data-named={named || undefined}
                  data-active={tab.active || undefined}
                  data-ring={ringOf(tab.tabId) ?? undefined}
                  data-testid="mini-browser-tab"
                  title={named ? undefined : tab.title}
                >
                  <TabIcon url={tab.iconUrl} />
                  {named && <span className="oh-mini-browser-tab-name">{tab.title}</span>}
                </span>
              ))}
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

/** The small mark a legend shows beside its words: an active tab, or a ring. */
export function MiniBrowserKey({ mark }: { mark: 'active' | MiniBrowserRing }) {
  return <i className="oh-mini-browser-key" data-mark={mark} aria-hidden="true" />;
}
