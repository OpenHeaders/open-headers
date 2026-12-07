/**
 * A tick on a spec's page keeps the focus through its own press, so the
 * page's keys go on from it: where the browser gives a pressed tick no
 * focus of its own, the tick takes it.
 */

import type { CheckboxChangeEvent } from 'antd';

export function holdTickFocus(event: CheckboxChangeEvent): void {
  const tick = event.nativeEvent.target;
  if (tick instanceof HTMLElement && document.activeElement !== tick) tick.focus({ preventScroll: true });
}
