/**
 * Which way a card's schemas are read: as their JSON, or as their
 * fields. A card holds one answer for every schema it draws
 * (`SpecCardReadingScope`), so the way picked on one is the way of the
 * others — a person who writes a schema's fields picks them once for
 * the part they are in. A card starts at the JSON.
 */

import type React from 'react';
import { createContext, useContext, useMemo, useState } from 'react';

export type SpecCardReading = 'json' | 'fields';

interface SpecCardReadingPick {
  reading: SpecCardReading;
  onReading: (reading: SpecCardReading) => void;
}

const SpecCardReadingContext = createContext<SpecCardReadingPick>({ reading: 'json', onReading: () => undefined });

export const SpecCardReadingScope: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [reading, onReading] = useState<SpecCardReading>('json');
  const pick = useMemo(() => ({ reading, onReading }), [reading]);
  return <SpecCardReadingContext.Provider value={pick}>{children}</SpecCardReadingContext.Provider>;
};

export function useSpecCardReading(): SpecCardReadingPick {
  return useContext(SpecCardReadingContext);
}
