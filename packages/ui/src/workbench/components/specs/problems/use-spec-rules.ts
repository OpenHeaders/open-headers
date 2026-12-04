/**
 * The rules over a spec's text, as the tab asks for them: after each
 * idle read of the text, for an OpenAPI or AsyncAPI text that reads, on
 * a host that runs the rules (`@openheaders/spec-rules/host`).
 *
 * The last answer stays while the next check is out, so a list does not
 * blink at every pause in typing; an answer counts only for the latest
 * text asked. Until the first answer the standing is `pending`. A text
 * that does not read has no rule findings — its reader's fault is the
 * one problem said — and is not asked about; once the text reads again
 * the last answer shows until the new one lands, so an open list is not
 * emptied by a half-typed line.
 * A host that runs no rules leaves the standing at `none`, or at
 * `elsewhere` where it declared that the rules run on another browser.
 *
 * A check is asked with the workspace's rules file as text, or with
 * none where the workspace has none. Nothing is asked until the file is
 * known, so a text is not checked without the workspace's rules and
 * then again with them; a rules file that changes or leaves is a new
 * ask for the text that stands, as an edit of the text is.
 *
 * The tab is the asker: its newer text takes the place of its own
 * waiting one at the host, and of no other tab's.
 */

import { hasCapability } from '@openheaders/core/capabilities';
import type { SpecFormat } from '@openheaders/core/types';
import type { RuledFormat } from '@openheaders/spec-rules/finding';
import { getSpecRulesHost, type RulesCheckOutcome } from '@openheaders/spec-rules/host';
import { ruledFormatOf } from '@openheaders/spec-rules/rule-problems';
import type { SpecRulesFile } from '@openheaders/ui/shared/hooks/readers/useSpecRulesFile';
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { NO_RULES_STANDING, type SpecRulesStanding, standingAfter } from './spec-rules-standing';

const PENDING: SpecRulesStanding = { kind: 'pending' };
const ASKED_AGAIN: SpecRulesStanding = { kind: 'asked-again' };

export interface SpecRules {
  standing: SpecRulesStanding;
  /** Whether this host checks a text of this format against rules. */
  runHere: boolean;
  /** A person asked: check the text again though the rules were given up on it. */
  checkAgain(): void;
}

/**
 * @param text the text the tab's problems were read from; `null` before the first read
 * @param reads whether that text reads as a document of its format
 * @param rulesFile the workspace's rules file, as far as the page knows it
 */
export function useSpecRules(
  text: string | null,
  format: SpecFormat,
  reads: boolean,
  rulesFile: SpecRulesFile,
): SpecRules {
  const host = getSpecRulesHost();
  const ruled = ruledFormatOf(format);
  const rulesKnown = rulesFile.known;
  const rulesText = rulesFile.known ? rulesFile.text : null;
  const asker = useId();
  const [answered, setAnswered] = useState<SpecRulesStanding>(NO_RULES_STANDING);
  const lastAsk = useRef(0);

  const take = useCallback((asked: string, askedFormat: RuledFormat, check: Promise<RulesCheckOutcome>) => {
    lastAsk.current += 1;
    const ask = lastAsk.current;
    void check.then((outcome) => {
      if (ask !== lastAsk.current) return;
      const standing = standingAfter(asked, askedFormat, outcome);
      if (standing !== null) setAnswered(standing);
    });
  }, []);

  useEffect(() => {
    if (host === null || ruled === null || text === null || !reads || !rulesKnown) return;
    take(text, ruled, host.check(asker, text, ruled, rulesText));
  }, [host, ruled, asker, text, reads, rulesKnown, rulesText, take]);

  // An answer that comes after the tab is gone is nobody's.
  useEffect(
    () => () => {
      lastAsk.current += 1;
    },
    [],
  );

  const checkAgain = useCallback(() => {
    if (host === null || ruled === null || text === null || !rulesKnown) return;
    setAnswered(ASKED_AGAIN);
    take(text, ruled, host.checkAgain(asker, text, ruled, rulesText));
  }, [host, ruled, asker, text, rulesKnown, rulesText, take]);

  const runHere = host !== null && ruled !== null;
  const saidElsewhere = !runHere && ruled !== null && hasCapability('specRulesElsewhere');
  const elsewhere = useMemo<SpecRulesStanding | null>(
    () => (saidElsewhere && ruled !== null ? { kind: 'elsewhere', format: ruled } : null),
    [saidElsewhere, ruled],
  );

  if (!runHere) return { standing: elsewhere ?? NO_RULES_STANDING, runHere, checkAgain };
  if (text === null || !reads) return { standing: NO_RULES_STANDING, runHere, checkAgain };
  return { standing: answered.kind === 'none' ? PENDING : answered, runHere, checkAgain };
}
