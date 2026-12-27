/**
 * The rules file's tab's text, kept in step with the workspace's rules
 * file (`rules-file-draft`): what the tab shows, whether it holds work,
 * and the two ways a person changes it — typing, and starting a rules
 * file, from one of the start page's texts, where the workspace has none.
 *
 * Until the page knows whether the workspace has a rules file the tab
 * holds nothing and follows nothing.
 */

import type { SpecRulesFile } from '@openheaders/ui/shared/hooks/readers/useSpecRulesFile';
import { useCallback, useState } from 'react';
import {
  NO_RULES_FILE_DRAFT,
  type RulesFileDraft,
  rulesFileDraftFollowing,
  rulesFileDraftIsDirty,
} from './rules-file-draft';
import { isRulesFileStarter } from './rules-file-starter';

export interface RulesFileDraftState {
  /** The text in the tab; `null` where the tab shows none. */
  text: string | null;
  isDirty: boolean;
  /** A started rules file nobody typed in: Save is offered, and the tab holds no work. */
  nothingTyped: boolean;
  setText(text: string): void;
  /** Puts a start's text in the tab; nothing is written. */
  start(text: string): void;
}

export function useRulesFileDraft(file: SpecRulesFile): RulesFileDraftState {
  const [held, setHeld] = useState<RulesFileDraft>(NO_RULES_FILE_DRAFT);
  const draft = file.known ? rulesFileDraftFollowing(held, file.text) : held;
  if (draft !== held) setHeld(draft);

  const setText = useCallback((text: string) => setHeld((before) => ({ ...before, text })), []);

  return {
    text: draft.text,
    isDirty: rulesFileDraftIsDirty(draft),
    nothingTyped: draft.base === null && draft.text !== null && isRulesFileStarter(draft.text),
    setText,
    start: setText,
  };
}
