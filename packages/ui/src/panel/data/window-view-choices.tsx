/**
 * What a person set in the panel's tools that is the window's own — a
 * filter, its switches, the columns shown — kept above the part of the
 * panel that is mounted again for each tab it inspects.
 *
 * The panel is one debugging window: moved to another tab, by a press or by
 * following the focused tab, it shows that tab's requests under the filters
 * and columns the person left. So a choice is held once for the window,
 * under its name, never once a tab: the holder has as many entries as the
 * panel has such choices, however many tabs the window visits, and goes
 * with the window's page. What belongs to one tab's own rows — the request
 * selected, the tabs open on its requests — is not kept here.
 *
 * A choice is read like a state (`useWindowViewChoice`). Its reader is
 * drawn again only when that choice changes: a letter typed into one tool's
 * filter draws no other tool. Where no holder is mounted — a tool drawn by
 * itself — it is a state of the reader's own.
 */

import type { NetworkCustomNestedLevel } from '@openheaders/ui/workbench/settings/schema/devpanel-network';
import {
  createContext,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
  useCallback,
  useContext,
  useState,
  useSyncExternalStore,
} from 'react';
import type { FilterConfig } from './filter-engine';
import type { SortableColumnKey } from './network-columns';
import type { CustomThrottleDraft } from './network-throttle-presets';
import type { SearchSourceKind } from './search/search-doc';
import type { StorageSection } from './storage/storage-section';
import type { TextMatchConfig } from './text-match';
import type { RecordingWindow } from './use-recording-windows';

/** The window's choices, by name. */
export interface WindowViewChoices {
  /** The resource types the Network list is narrowed to; none = all. */
  networkTypeFilter: ReadonlySet<string>;
  /** The Network list's filter line, as typed. */
  networkUrlFilter: string;
  /** The Network filter's switches. Its page origin is the inspected tab's, set by the panel for each tab. */
  networkFilterConfig: FilterConfig;
  /** Whether the Network toolbar shows its filter bar. */
  networkFilterShown: boolean;
  /** The Network list's columns that are shown. */
  networkColumns: ReadonlySet<SortableColumnKey>;
  /** Whether the Network list keeps its rows across a navigation. */
  networkPreserveLog: boolean;
  /** The spans of the wall clock the Network recorder was on; it is on while one is open. */
  networkRecording: readonly RecordingWindow[];
  /** The levels of the Network list's Custom (nested) sort, as built. */
  networkCustomNested: readonly NetworkCustomNestedLevel[];
  /** The throttle's Custom form, as typed; a throttle that is applied stays its tab's. */
  networkCustomThrottle: CustomThrottleDraft;
  /** The Console's filter line, as typed, and its switches. */
  consoleTextFilter: string;
  consoleFilterConfig: TextMatchConfig;
  /** The Search tool's line, its switches and the sources it reads, as they stand before a search is run. */
  searchQuery: string;
  searchConfig: TextMatchConfig;
  searchSources: ReadonlyArray<SearchSourceKind>;
  /** The Storage tool's section shown, its filter line and its switches. */
  storageSection: StorageSection;
  storageTextFilter: string;
  storageFilterConfig: TextMatchConfig;
}

export type WindowViewChoice = keyof WindowViewChoices;

type Update<T> = (before: T) => T;

function isUpdate<T>(action: SetStateAction<T>): action is Update<T> {
  return typeof action === 'function';
}

interface HeldChoices {
  /** The choice as it was last set; `undefined` until it is. */
  get<K extends WindowViewChoice>(name: K): WindowViewChoices[K] | undefined;
  /** Set the choice; `unset` is what it reads as until it was first set. */
  set<K extends WindowViewChoice>(
    name: K,
    action: SetStateAction<WindowViewChoices[K]>,
    unset: WindowViewChoices[K],
  ): void;
  /** Hear the changes of one choice. */
  subscribe(name: WindowViewChoice, onChange: () => void): () => void;
}

function createHeldChoices(): HeldChoices {
  const made: Partial<WindowViewChoices> = {};
  const readers = new Map<WindowViewChoice, Set<() => void>>();
  return {
    get: (name) => made[name],
    set(name, action, unset) {
      const before = made[name] ?? unset;
      const after = isUpdate(action) ? action(before) : action;
      if (Object.is(after, before)) return;
      made[name] = after;
      for (const onChange of [...(readers.get(name) ?? [])]) onChange();
    },
    subscribe(name, onChange) {
      const of = readers.get(name) ?? new Set();
      readers.set(name, of);
      of.add(onChange);
      return () => {
        of.delete(onChange);
        if (of.size === 0) readers.delete(name);
      };
    },
  };
}

const HeldChoicesContext = createContext<HeldChoices | null>(null);

const NO_CHANGES = (): (() => void) => () => {};

/** Holds the window's choices for everything drawn under it, for as long as it is mounted. */
export function WindowViewChoicesProvider({ children }: { children: ReactNode }) {
  const [held] = useState(createHeldChoices);
  return <HeldChoicesContext.Provider value={held}>{children}</HeldChoicesContext.Provider>;
}

/**
 * One of the window's choices, read and set like a state: `initial` is what
 * it is until the person first sets it.
 */
export function useWindowViewChoice<K extends WindowViewChoice>(
  name: K,
  initial: WindowViewChoices[K] | (() => WindowViewChoices[K]),
): [WindowViewChoices[K], Dispatch<SetStateAction<WindowViewChoices[K]>>] {
  const held = useContext(HeldChoicesContext);
  // The reader's own state where no holder is mounted; under a holder it is
  // never set, and stands for the choice not yet made.
  const own = useState(initial);
  const [unset] = own;
  const subscribe = useCallback(
    (onChange: () => void) => (held ? held.subscribe(name, onChange) : NO_CHANGES()),
    [held, name],
  );
  const read = useCallback(() => held?.get(name), [held, name]);
  const made = useSyncExternalStore(subscribe, read);
  const set = useCallback<Dispatch<SetStateAction<WindowViewChoices[K]>>>(
    (action) => held?.set(name, action, unset),
    [held, name, unset],
  );
  return held ? [made ?? unset, set] : own;
}
