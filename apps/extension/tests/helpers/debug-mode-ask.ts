/**
 * The card a press opens before it turns Debug mode on, as a suite reads
 * it. A closed popover stays in the page while it leaves — and the leave
 * never ends under jsdom — so "shown" is read off the popover, never off
 * the card's presence: a card on its way out is not the card asked for.
 */

import { screen, waitFor } from '@testing-library/react';

function shownCard(): HTMLElement | null {
  const shown = screen.queryAllByTestId('debug-mode-ask').find((card) => {
    const popover = card.closest('.ant-popover');
    return popover != null && !/-leave\b|ant-popover-hidden/.test(popover.className);
  });
  return shown ?? null;
}

/** The card, once it stands open. */
export function findAskCard(): Promise<HTMLElement> {
  return waitFor(() => {
    const card = shownCard();
    if (card === null) throw new Error('The card is not shown.');
    return card;
  });
}

/** Whether the card stands open: mounted, and its popover not on its way out. */
export function askCardShown(): boolean {
  return shownCard() !== null;
}
