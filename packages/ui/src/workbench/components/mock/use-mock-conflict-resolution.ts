/**
 * What the mock's tab does about a change of its draft that another
 * surface saved over: the count the banner shows, its two whole
 * answers, and the merge dialog's three texts with the door its result
 * comes back through.
 *
 * The reading is the draft's own (`mock-draft`), at the write's grain —
 * a field, a whole route. The texts are the mock's file as git shows
 * it, so a body reads as the block it is; the result is read back as
 * that file, and one that does not read is refused by the dialog.
 */

import { parseMock, serializeMock } from '@openheaders/core/codec/yaml';
import { freshDocument } from '@openheaders/core/schemas';
import type { Mock } from '@openheaders/core/types';
import { useCallback, useMemo, useState } from 'react';
import {
  conflictCount,
  type DraftConflicts,
  draftAncestor,
  draftFromMock,
  draftWithSaved,
  type MockDraft,
  mockWithDraft,
  NO_CONFLICTS,
  standingConflicts,
} from './mock-draft';

interface UseMockConflictResolutionArgs {
  mock: Mock | null;
  draft: MockDraft | null;
  conflicts: DraftConflicts;
  /** The draft the person settled on: every conflict ends with it. */
  onResolve: (draft: MockDraft) => void;
}

export interface MockConflictResolution {
  count: number;
  isConflictDialogOpen: boolean;
  setConflictDialogOpen: (open: boolean) => void;
  handleKeepAllMine: () => void;
  handleUseAllSaved: () => void;
  handleResolveText: (text: string) => void;
  savedText: string;
  baseText: string | undefined;
  mineText: string;
}

const fileText = (mock: Mock, edited: MockDraft): string => serializeMock(freshDocument(mockWithDraft(mock, edited)));

export function useMockConflictResolution({
  mock,
  draft,
  conflicts,
  onResolve,
}: UseMockConflictResolutionArgs): MockConflictResolution {
  const saved = useMemo(() => (mock === null ? null : draftFromMock(mock)), [mock]);
  const standing = useMemo(
    () => (draft === null || saved === null ? NO_CONFLICTS : standingConflicts(conflicts, draft, saved)),
    [conflicts, draft, saved],
  );
  const [isConflictDialogOpen, setConflictDialogOpen] = useState(false);

  const handleKeepAllMine = useCallback(() => {
    if (draft !== null) onResolve(draft);
  }, [draft, onResolve]);

  const handleUseAllSaved = useCallback(() => {
    if (draft !== null && saved !== null) onResolve(draftWithSaved(standing, draft, saved));
  }, [standing, draft, saved, onResolve]);

  const handleResolveText = useCallback(
    (text: string) => {
      if (mock !== null) onResolve(draftFromMock(parseMock(text, { path: mock.path }).value));
    },
    [mock, onResolve],
  );

  const savedText = useMemo(
    () => (isConflictDialogOpen && mock !== null ? serializeMock(freshDocument(mock)) : ''),
    [isConflictDialogOpen, mock],
  );
  const mineText = useMemo(
    () => (isConflictDialogOpen && mock !== null && draft !== null ? fileText(mock, draft) : ''),
    [isConflictDialogOpen, mock, draft],
  );
  const baseText = useMemo(
    () =>
      isConflictDialogOpen && mock !== null && draft !== null && saved !== null
        ? fileText(mock, draftAncestor(standing, draft, saved))
        : undefined,
    [isConflictDialogOpen, mock, draft, saved, standing],
  );

  return {
    count: conflictCount(standing),
    isConflictDialogOpen,
    setConflictDialogOpen,
    handleKeepAllMine,
    handleUseAllSaved,
    handleResolveText,
    savedText,
    baseText,
    mineText,
  };
}
