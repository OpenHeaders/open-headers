/**
 * A text as it stands after the typing pause — what a tab asks about,
 * so typing never asks at each key. The first text is taken at once,
 * and so is a text that leaves (`null`); each later text once it has
 * stood unchanged for the pause.
 */

import { useEffect, useRef, useState } from 'react';

export function useSettledText(text: string | null, pauseMs: number): string | null {
  const [settled, setSettled] = useState(text);
  const held = useRef(text);

  useEffect(() => {
    if (text === held.current) return;
    const settle = () => {
      held.current = text;
      setSettled(text);
    };
    if (text === null || held.current === null) {
      settle();
      return;
    }
    const timer = setTimeout(settle, pauseMs);
    return () => clearTimeout(timer);
  }, [text, pauseMs]);

  return text === null ? null : settled;
}
