/**
 * A load that is asked for again and again, answered in the order asked.
 *
 * A surface that re-reads the host at each of its broadcasts starts a
 * read per broadcast: a run of them is a run of reads, and their answers
 * come back in whatever order the host got to them, so the last one in
 * may be an older state than the one it replaces. Here one read is out
 * at a time. An ask that arrives while it is out is kept as one more
 * read behind it, however many asks there were, so a run of asks costs
 * two reads and the last answer taken is of a read that set out after
 * the last ask.
 */

export interface LatestLoad {
  /** Ask for the load: it sets out now when none is out, once more behind the one that is. */
  request(): void;
  /** Nothing is taken from here on; a load that is out ends unheard and none sets out. */
  dispose(): void;
}

/**
 * `load` reads the host; `take` is handed each answer that comes back
 * while the load is still wanted. A load that fails is taken as no
 * answer, and the one behind it sets out as after any other.
 */
export function createLatestLoad<Answer>(load: () => Promise<Answer>, take: (answer: Answer) => void): LatestLoad {
  let out = false;
  let askedAgain = false;
  let disposed = false;

  const settle = (): void => {
    out = false;
    if (!askedAgain || disposed) return;
    askedAgain = false;
    setOut();
  };

  const setOut = (): void => {
    out = true;
    void load().then((answer) => {
      try {
        if (!disposed) take(answer);
      } finally {
        settle();
      }
    }, settle);
  };

  return {
    request() {
      if (disposed) return;
      if (out) {
        askedAgain = true;
        return;
      }
      setOut();
    },
    dispose() {
      disposed = true;
    },
  };
}
