/**
 * What the Spec Preview window shows: the card of the part the focused
 * spec tab's caret is in.
 *
 * Everything is read from what the tab itself says — its outline with
 * the text that outline was read from (`spec-live-outline`) and the
 * chain of keys down to its caret's part (`spec-live-caret`) — so the
 * card is of the text as it stands after the typing pause, saved or
 * not. The text is parsed once for all its cards, and a card is built
 * when the caret reaches another part. A window that does not show
 * reads neither store's value and derives nothing.
 */

import { useMemo, useSyncExternalStore } from 'react';
import type { WorkbenchTab } from '../../../types';
import { buildSpecCard, readSpecCardSource, type SpecCard } from '../../specs/spec-card';
import { getSpecLiveCarets, subscribeSpecLiveCarets } from '../../specs/spec-live-caret';
import { getSpecLiveOutlines, subscribeSpecLiveOutlines } from '../../specs/spec-live-outline';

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
  const chain = useSyncExternalStore(subscribeSpecLiveCarets, () =>
    specUid === null ? undefined : getSpecLiveCarets().get(specUid),
  );
  const text = outline?.text;
  const format = outline?.format;
  const groups = outline?.groups;
  const source = useMemo(
    () =>
      text === undefined || format === undefined || groups === undefined
        ? null
        : readSpecCardSource(text, format, groups),
    [text, format, groups],
  );
  const card = useMemo(() => (source === null ? null : buildSpecCard(source, chain ?? [])), [source, chain]);
  const behind = outline?.behind === true;
  return useMemo(() => {
    if (specUid === null) return NONE;
    return card === null ? UNREAD : { state: 'card', specUid, card, behind };
  }, [specUid, card, behind]);
}
