/**
 * The rules file's own text, as its tab asks about it: how the text
 * stands by itself, saved or not, on a host that runs the rules
 * (`@openheaders/spec-rules/host`). The tab hands the text as it stands
 * after the typing pause; with no text there is nothing to ask.
 *
 * The last answer stays while the next ask is out, so a list does not
 * blink at every pause in typing; an answer counts only for the latest
 * text asked. Until the first answer the standing is `pending`. A text
 * that leaves takes its answer with it: what was said of a rules file
 * that is gone is said of no later one.
 * A host that runs no rules leaves the standing at `none`, or at
 * `elsewhere` where it declared that the rules run on another browser.
 *
 * The tab is the asker: its newer text takes the place of its own
 * waiting one at the host, and of no spec's tab's.
 */

import { hasCapability } from '@openheaders/core/capabilities';
import { getSpecRulesHost, type RulesFileCheckOutcome } from '@openheaders/spec-rules/host';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import {
  NO_RULES_FILE_STANDING,
  type RulesFileCheckStanding,
  rulesFileStandingAfter,
} from './rules-file-check-standing';

const PENDING: RulesFileCheckStanding = { kind: 'pending' };
const ASKED_AGAIN: RulesFileCheckStanding = { kind: 'asked-again' };
const ELSEWHERE: RulesFileCheckStanding = { kind: 'elsewhere' };

export interface RulesFileCheck {
  standing: RulesFileCheckStanding;
  /** Whether this host reads a rules file's text. */
  runHere: boolean;
  /** A person asked: read the text again though the rules were given up on it. */
  checkAgain(): void;
}

/** @param text the tab's text as it stands after the typing pause; `null` where the tab holds none */
export function useRulesFileCheck(text: string | null): RulesFileCheck {
  const host = getSpecRulesHost();
  const asker = useId();
  const [answered, setAnswered] = useState<RulesFileCheckStanding>(NO_RULES_FILE_STANDING);
  const lastAsk = useRef(0);

  const take = useCallback((asked: string, check: Promise<RulesFileCheckOutcome>) => {
    lastAsk.current += 1;
    const ask = lastAsk.current;
    void check.then((outcome) => {
      if (ask !== lastAsk.current) return;
      const standing = rulesFileStandingAfter(asked, outcome);
      if (standing !== null) setAnswered(standing);
    });
  }, []);

  useEffect(() => {
    if (host === null) return;
    if (text === null) {
      lastAsk.current += 1;
      setAnswered(NO_RULES_FILE_STANDING);
      return;
    }
    take(text, host.checkRulesFile(asker, text));
  }, [host, asker, text, take]);

  // An answer that comes after the tab is gone is nobody's.
  useEffect(
    () => () => {
      lastAsk.current += 1;
    },
    [],
  );

  const checkAgain = useCallback(() => {
    if (host === null || text === null) return;
    setAnswered(ASKED_AGAIN);
    take(text, host.checkRulesFileAgain(asker, text));
  }, [host, asker, text, take]);

  const runHere = host !== null;
  if (text === null) return { standing: NO_RULES_FILE_STANDING, runHere, checkAgain };
  if (!runHere) {
    const standing = hasCapability('specRulesElsewhere') ? ELSEWHERE : NO_RULES_FILE_STANDING;
    return { standing, runHere, checkAgain };
  }
  return { standing: answered.kind === 'none' ? PENDING : answered, runHere, checkAgain };
}
