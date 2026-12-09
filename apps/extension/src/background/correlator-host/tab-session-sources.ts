/**
 * A tab's DevTools sessions, as more than one source names them.
 *
 * {@link CdpAttachController} takes one list of live sessions per tab.
 * DevTools open on the tab is one source of them (`devtools-port-presence`);
 * the Inspect window held on the tab is another, and counts as DevTools
 * open there. Each source says its own list for a tab; the tab's sessions
 * are all of them together, fanned when that whole list changes.
 *
 * Pure: no browser API.
 */

type SessionsListener = (tabId: number, sessions: readonly string[]) => void;

export interface TabSessionSources {
  /** A new source: the way it says its own sessions of a tab (`[]` = none left). */
  source(): SessionsListener;
}

export function createTabSessionSources(onSessions: SessionsListener): TabSessionSources {
  const sources: Array<Map<number, readonly string[]>> = [];
  const fanned = new Map<number, string>();

  const fan = (tabId: number): void => {
    const sessions = [...new Set(sources.flatMap((said) => said.get(tabId) ?? []))];
    const key = JSON.stringify(sessions);
    if ((fanned.get(tabId) ?? '[]') === key) return;
    if (sessions.length === 0) fanned.delete(tabId);
    else fanned.set(tabId, key);
    onSessions(tabId, sessions);
  };

  return {
    source() {
      const said = new Map<number, readonly string[]>();
      sources.push(said);
      return (tabId, sessions) => {
        if (sessions.length === 0) said.delete(tabId);
        else said.set(tabId, sessions);
        fan(tabId);
      };
    },
  };
}
