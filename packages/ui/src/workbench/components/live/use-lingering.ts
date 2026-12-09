import { useEffect, useState } from 'react';

/**
 * A value that outlives its source: once the source empties the last
 * value stays for `ms`, and a new one is taken at once.
 */
export function useLingering<T>(value: T | null, ms: number): T | null {
  const [held, setHeld] = useState(value);
  useEffect(() => {
    if (value !== null) {
      setHeld(value);
      return;
    }
    const timer = setTimeout(() => setHeld(null), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return value ?? held;
}
