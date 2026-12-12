/**
 * What the window's holder (`window-view-choices`) has under the names its
 * tools' filter lines, their switches and the Network toolbar's two ticks
 * are kept by. Drawn beside a tool under one holder, it says which name the
 * tool wrote — and that it wrote no other tool's.
 */

import { DEFAULT_TEXT_MATCH_CONFIG, type TextMatchConfig } from '@openheaders/ui/panel/data/text-match';
import { useWindowViewChoice } from '@openheaders/ui/panel/data/window-view-choices';
import { screen } from '@testing-library/react';

export interface HeldChoices {
  /** The tools' filter lines, as typed. */
  lines: { network: string; console: string; storage: string; search: string };
  /** The switches of the lines that share one kind of set. */
  switches: { console: TextMatchConfig; storage: TextMatchConfig; search: TextMatchConfig };
  /** The Network toolbar's ticks. */
  ticks: { filterShown: boolean; preserveLog: boolean };
}

/** As a window has them before a person sets anything. */
export const NOTHING_SET: HeldChoices = {
  lines: { network: '', console: '', storage: '', search: '' },
  switches: {
    console: DEFAULT_TEXT_MATCH_CONFIG,
    storage: DEFAULT_TEXT_MATCH_CONFIG,
    search: DEFAULT_TEXT_MATCH_CONFIG,
  },
  ticks: { filterShown: true, preserveLog: true },
};

const TEST_ID = 'held-window-choices';

export function HeldChoicesByName() {
  const [network] = useWindowViewChoice('networkUrlFilter', NOTHING_SET.lines.network);
  const [consoleLine] = useWindowViewChoice('consoleTextFilter', NOTHING_SET.lines.console);
  const [storage] = useWindowViewChoice('storageTextFilter', NOTHING_SET.lines.storage);
  const [search] = useWindowViewChoice('searchQuery', NOTHING_SET.lines.search);
  const [consoleSwitches] = useWindowViewChoice('consoleFilterConfig', NOTHING_SET.switches.console);
  const [storageSwitches] = useWindowViewChoice('storageFilterConfig', NOTHING_SET.switches.storage);
  const [searchSwitches] = useWindowViewChoice('searchConfig', NOTHING_SET.switches.search);
  const [filterShown] = useWindowViewChoice('networkFilterShown', NOTHING_SET.ticks.filterShown);
  const [preserveLog] = useWindowViewChoice('networkPreserveLog', NOTHING_SET.ticks.preserveLog);
  const held: HeldChoices = {
    lines: { network, console: consoleLine, storage, search },
    switches: { console: consoleSwitches, storage: storageSwitches, search: searchSwitches },
    ticks: { filterShown, preserveLog },
  };
  return <output data-testid={TEST_ID}>{JSON.stringify(held)}</output>;
}

/** What the holder has now, as `HeldChoicesByName` draws it. */
export function heldChoices(): HeldChoices {
  return JSON.parse(screen.getByTestId(TEST_ID).textContent ?? '');
}
