/**
 * The section a container editor shows: the one an opener asked for —
 * followed on every change of the ask — and otherwise the user's own
 * choice, reported so the tab remembers where they left.
 */

import { useCallback, useEffect, useState } from 'react';

export function useContainerSection<S extends string>(
  /** The asked-for section, already one the container offers; undefined leaves the editor's own choice. */
  asked: S | undefined,
  /** The section shown when nothing was asked for. */
  home: S,
  onSectionChange: ((section: S) => void) | undefined,
): [S, (next: S) => void] {
  const [active, setActive] = useState<S>(asked ?? home);
  useEffect(() => {
    if (asked !== undefined) setActive(asked);
  }, [asked]);
  const show = useCallback(
    (next: S) => {
      setActive(next);
      onSectionChange?.(next);
    },
    [onSectionChange],
  );
  return [active, show];
}
