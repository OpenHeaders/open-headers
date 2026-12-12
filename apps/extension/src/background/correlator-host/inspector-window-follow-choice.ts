/**
 * `inspector-window-follow-choice` — whether a new Inspect window follows
 * the tab in front: the person's last choice at the window's own switch.
 *
 * A window follows unless the person turned following off. Each turn of the
 * switch is kept, and the next window opens as they left it.
 *
 * The choice is kept in the extension's local area: on this device, for
 * this browser profile, across browser sessions. It is no setting — nothing
 * synced, no policy and nothing remote writes it. The background alone
 * reads and writes it, and writes it only on the word of the window it
 * holds.
 */

import { getBrowserAPI } from '@/types/browser';

export const INSPECTOR_WINDOW_FOLLOW_CHOICE_KEY = 'oh.inspectorWindow.followChoice';

/** Whether a new window follows: yes, unless the choice kept is an off. */
export async function readFollowChoice(): Promise<boolean> {
  try {
    const kept: unknown = (await getBrowserAPI().storage?.local?.get(INSPECTOR_WINDOW_FOLLOW_CHOICE_KEY))?.[
      INSPECTOR_WINDOW_FOLLOW_CHOICE_KEY
    ];
    return kept !== false;
  } catch {
    return true;
  }
}

/** Keep the choice the person made at the window's switch. */
export async function keepFollowChoice(follow: boolean): Promise<void> {
  try {
    await getBrowserAPI().storage?.local?.set({ [INSPECTOR_WINDOW_FOLLOW_CHOICE_KEY]: follow });
  } catch {
    // Storage unavailable — the next window follows.
  }
}
