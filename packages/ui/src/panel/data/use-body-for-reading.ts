/**
 * A body laid out for reading, for one viewer: the formatted text where
 * the shared formatter has one, `null` where the body is shown as sent,
 * and whether a formatter is still at work.
 *
 * JSON is laid out in the render that asks for it; markup and code come
 * back from Prettier a moment later, keyed by the text they were made
 * from, so a result never draws against another body.
 */

import {
  type CodeReadingKind,
  formatCodeForReading,
  formatJsonForReading,
  isTokenReadingKind,
} from '@openheaders/ui/shared/body-format';
import type { BodyReadingKind } from '@openheaders/ui/shared/mime';
import { useEffect, useMemo, useState } from 'react';

export interface BodyForReading {
  /** The body as laid out; `null` while it is not, and where it is shown as sent. */
  formatted: string | null;
  /** A formatter is at work on this text. */
  pending: boolean;
}

interface CodeResult {
  source: string;
  kind: CodeReadingKind;
  formatted: string | null;
}

/** `kind` is `null` where the body is not to be laid out at all. */
export function useBodyForReading(text: string, kind: BodyReadingKind | null): BodyForReading {
  const codeKind = kind !== null && !isTokenReadingKind(kind) ? kind : null;
  const byTokens = useMemo(
    () => (kind !== null && isTokenReadingKind(kind) ? formatJsonForReading(text, kind) : null),
    [text, kind],
  );
  const [code, setCode] = useState<CodeResult | null>(null);

  useEffect(() => {
    if (codeKind === null) return;
    let stale = false;
    void formatCodeForReading(text, codeKind).then((formatted) => {
      if (!stale) setCode({ source: text, kind: codeKind, formatted });
    });
    return () => {
      stale = true;
    };
  }, [text, codeKind]);

  if (codeKind === null) return { formatted: byTokens, pending: false };
  const settled = code !== null && code.source === text && code.kind === codeKind;
  return { formatted: settled ? code.formatted : null, pending: !settled };
}
