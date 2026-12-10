/**
 * Which read of a storage document may land.
 *
 * A document reads two ways. Its OWN read — the mount's, a re-read the
 * person asks for, a save's — shows "Loading…" until its answer is in.
 * A CATCH-UP (`use-document-sync.ts`) folds a fresh answer into a
 * document already shown, silently. Only the latest read lands, and the
 * own read is the one the document waits on: a catch-up never starts
 * while it is out, so no answer the document waits for is ever dropped.
 */

import { useState } from 'react';

export interface DocumentReads {
  /** The document's own read starts: every read out before it is
   *  superseded. The answer is asked once the read is in — whether it
   *  is still the one to land. */
  own: () => () => boolean;
  /** A catch-up starts — `null` while the document's own read is out,
   *  which lands the same truth. Answers as `own` does. */
  catchUp: () => (() => boolean) | null;
  /** The document is set with no read: every read out is superseded. */
  supersede: () => void;
}

export function createDocumentReads(): DocumentReads {
  let latest = 0;
  let ownOut = false;
  return {
    own() {
      const read = ++latest;
      ownOut = true;
      return () => {
        if (read !== latest) return false;
        ownOut = false;
        return true;
      };
    },
    catchUp() {
      if (ownOut) return null;
      const read = ++latest;
      return () => read === latest;
    },
    supersede() {
      latest += 1;
      ownOut = false;
    },
  };
}

/** One document's reads, for as long as it is mounted. */
export function useDocumentReads(): DocumentReads {
  const [reads] = useState(createDocumentReads);
  return reads;
}
