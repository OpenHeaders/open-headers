/**
 * The audit log as the page holds it: what it is narrowed by, the lines
 * read so far, whether the server holds older ones, and the reads — the
 * first part again whenever the narrowing changes or Refresh is pressed,
 * the next part when the list's end nears. An answer to a read the page
 * has moved on from is dropped: the lines listed are always those of the
 * narrowing shown.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import type { AuditCursor, AuditLine } from './audit-line';
import { type AuditFilters, isNarrowed, NO_AUDIT_FILTERS, readAuditPart } from './audit-query';

interface Held {
  /** Null until the first answer. */
  readonly lines: readonly AuditLine[] | null;
  /** Where the next part starts; null at the log's end. */
  readonly next: AuditCursor | null;
}

const NOTHING_YET: Held = { lines: null, next: null };

export interface AuditLog {
  readonly filters: AuditFilters;
  readonly narrowed: boolean;
  readonly lines: readonly AuditLine[] | null;
  /** The server holds older lines than those read. */
  readonly more: boolean;
  /** A part is being read. */
  readonly reading: boolean;
  /** What the last read failed with, if it did. */
  readonly error: string | null;
  /** Narrows by the parts given; a part given as undefined is let go. */
  narrow(part: Partial<AuditFilters>): void;
  clear(): void;
  /** Reads from the newest line again, the narrowing kept. */
  refresh(): void;
  /** Reads the next part, where there is one and none is being read. */
  readOn(): void;
}

export function useAuditLog(): AuditLog {
  const [filters, setFilters] = useState(NO_AUDIT_FILTERS);
  const [held, setHeld] = useState(NOTHING_YET);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // The read the page waits for: an answer to an earlier one is not its to draw.
  const awaited = useRef(0);

  const read = useCallback(
    async (after?: AuditCursor): Promise<void> => {
      awaited.current += 1;
      const mine = awaited.current;
      setReading(true);
      setError(null);
      try {
        const part = await readAuditPart(filters, after);
        if (mine !== awaited.current) return;
        setHeld((had) => ({
          lines: after === undefined || had.lines === null ? part.entries : [...had.lines, ...part.entries],
          next: part.nextCursor,
        }));
      } catch (failure) {
        if (mine !== awaited.current) return;
        setError(failure instanceof Error ? failure.message : String(failure));
        // A first part that failed leaves a list to say so over; a later one keeps what was read.
        if (after === undefined) setHeld({ lines: [], next: null });
      } finally {
        if (mine === awaited.current) setReading(false);
      }
    },
    [filters],
  );

  useEffect(() => {
    void read();
  }, [read]);

  const { next } = held;
  return {
    filters,
    narrowed: isNarrowed(filters),
    lines: held.lines,
    more: next !== null,
    reading,
    error,
    narrow: (part) => setFilters((had) => ({ ...had, ...part })),
    clear: () => setFilters(NO_AUDIT_FILTERS),
    refresh: () => void read(),
    readOn: () => {
      if (next !== null && !reading) void read(next);
    },
  };
}
