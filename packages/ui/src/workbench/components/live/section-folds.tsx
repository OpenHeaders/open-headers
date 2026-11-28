/**
 * Which sections of the workflow view's panel are open (the workflow
 * runs plan, Decisions log, S39): a caret before a section's title opens
 * and shuts it, and what a caret was left at is kept on THIS device per
 * section — a step's Request, whatever the step and whatever the
 * workflow. A section whose caret was never pressed follows its own
 * default: shut where nothing is set in it as it is first drawn, open
 * otherwise.
 *
 * The record is read once as a workflow's view mounts and written on a
 * press. A section drawn outside a view keeps its caret for itself.
 */

import { hostLogger as logger } from '@openheaders/core/logger';
import { getHostStorage, UI } from '@openheaders/core/storage';
import type React from 'react';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const SCOPE = 'useKeptSectionFolds';

/** Section → open (`true`) or shut, for the sections whose caret was pressed. */
export type SectionFolds = Readonly<Record<string, boolean>>;

interface SectionFoldsValue {
  folds: SectionFolds;
  setFold: (section: string, open: boolean) => void;
}

const SectionFoldsContext = createContext<SectionFoldsValue | null>(null);

function readFolds(record: unknown): SectionFolds {
  if (typeof record !== 'object' || record === null || Array.isArray(record)) return {};
  const folds: Record<string, boolean> = {};
  for (const [section, open] of Object.entries(record)) {
    if (typeof open === 'boolean') folds[section] = open;
  }
  return folds;
}

/** The view's: what the device keeps, and the press that changes it. */
export const KeptSectionFolds: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [folds, setFolds] = useState<SectionFolds>({});

  useEffect(() => {
    const storage = getHostStorage();
    if (!storage) return;
    let cancelled = false;
    storage
      .get(UI.workflowSectionFolds)
      .then((record) => {
        const kept = readFolds(record);
        if (cancelled || Object.keys(kept).length === 0) return;
        // A caret pressed before the read came back is the newer word on its section.
        setFolds((pressed) => ({ ...kept, ...pressed }));
      })
      .catch((err: Error) => {
        logger.warn(SCOPE, `read failed: ${err.message}`);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const setFold = useCallback((section: string, open: boolean) => {
    setFolds((current) => ({ ...current, [section]: open }));
    const storage = getHostStorage();
    if (!storage) return;
    // Read-then-write against the persisted record: two views must not drop each other's sections.
    void storage
      .get(UI.workflowSectionFolds)
      .catch(() => undefined)
      .then((record) => storage.set(UI.workflowSectionFolds, { ...readFolds(record), [section]: open }))
      .catch((err: Error) => {
        logger.warn(SCOPE, `write failed: ${err.message}`);
      });
  }, []);

  const value = useMemo(() => ({ folds, setFold }), [folds, setFold]);
  return <SectionFoldsContext.Provider value={value}>{children}</SectionFoldsContext.Provider>;
};

/** A section's caret: whether it is open, and the press that turns it. */
export function useSectionFold(section: string, startsShut: boolean): [open: boolean, toggle: () => void] {
  const kept = useContext(SectionFoldsContext);
  const [own, setOwn] = useState<boolean | undefined>(undefined);
  // Where it starts is settled as the section is first drawn: one emptied while it is open stays open.
  const [startedShut] = useState(startsShut);
  const pressed = kept !== null ? kept.folds[section] : own;
  const open = pressed ?? !startedShut;
  const toggle = () => {
    if (kept !== null) kept.setFold(section, !open);
    else setOwn(!open);
  };
  return [open, toggle];
}
