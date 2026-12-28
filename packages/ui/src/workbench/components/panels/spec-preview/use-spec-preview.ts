/**
 * What the Spec Preview window shows: the card of the part the focused
 * spec tab's caret is in, or of the part a row's own press last opened
 * on the tab's page.
 *
 * Everything is read from what the tab itself says — its outline with
 * the text that outline was read from (`spec-live-outline`), the chain
 * of keys down to its caret's part and the chain down to the part a
 * press opened, for as long as the tab says one (`spec-live-caret`) —
 * so the card is of the text as it stands after the typing pause, saved
 * or not. The text is parsed once for all its readers
 * (`spec-live-source`), and a card is built when the window is shown
 * another part. A window that does not show reads no store's value and
 * derives nothing.
 */

import { useMemo, useSyncExternalStore } from 'react';
import type { WorkbenchTab } from '../../../types';
import { buildSpecCard, type SpecCard } from '../../specs/spec-card';
import {
  getSpecLiveCarets,
  getSpecLiveOpened,
  subscribeSpecLiveCarets,
  subscribeSpecLiveOpened,
} from '../../specs/spec-live-caret';
import { getSpecLiveOutlines, subscribeSpecLiveOutlines } from '../../specs/spec-live-outline';
import { specLiveSource } from '../../specs/spec-live-source';

export type SpecPreview =
  /** No spec tab has the focus, or the window does not show. */
  | { state: 'none' }
  /** A spec tab whose text has not parsed: there is no part to read. */
  | { state: 'unread' }
  | {
      state: 'card';
      specUid: string;
      card: SpecCard;
      /** The tab's text no longer parses: the card is of the last text that did. */
      behind: boolean;
    };

const NONE: SpecPreview = { state: 'none' };
const UNREAD: SpecPreview = { state: 'unread' };

export function useSpecPreview(activeTab: WorkbenchTab | null, active: boolean): SpecPreview {
  const specUid = active && activeTab?.mode === 'spec-edit' ? (activeTab.specUid ?? null) : null;
  const outline = useSyncExternalStore(subscribeSpecLiveOutlines, () =>
    specUid === null ? undefined : getSpecLiveOutlines().get(specUid),
  );
  const caret = useSyncExternalStore(subscribeSpecLiveCarets, () =>
    specUid === null ? undefined : getSpecLiveCarets().get(specUid),
  );
  const opened = useSyncExternalStore(subscribeSpecLiveOpened, () =>
    specUid === null ? undefined : getSpecLiveOpened().get(specUid),
  );
  const chain = opened ?? caret;
  const source = useMemo(() => (outline === undefined ? null : specLiveSource(outline)), [outline]);
  const card = useMemo(() => (source === null ? null : buildSpecCard(source, chain ?? [])), [source, chain]);
  const behind = outline?.behind === true;
  return useMemo(() => {
    if (specUid === null) return NONE;
    return card === null ? UNREAD : { state: 'card', specUid, card, behind };
  }, [specUid, card, behind]);
}
