/**
 * What a surface says of a `{{mock.…}}` reference for a state: the one
 * line and its tone, derived together and read by every surface that
 * names the reference — the list's row and the reference's own card —
 * so no two word it differently. A mock that runs and is reached says
 * the address a send dials; any other says the one thing between the
 * reference and an address, in the words the send's refusal has. A mock
 * a place was asked about and does not run has the one act that moves
 * it: Start, which the card offers.
 */

import type { MockReferenceState } from '@openheaders/core/mock';
import type { Translate } from '@openheaders/ui/context/LocaleContext';

export interface MockReferenceFace {
  line: string;
  /** `address` where the line is the address itself, to be set as code. */
  tone: 'address' | 'secondary' | 'warning';
  act: 'start' | null;
}

export function mockReferenceFace(state: MockReferenceState, t: Translate): MockReferenceFace {
  switch (state.kind) {
    case 'running':
      return { line: state.address, tone: 'address', act: null };
    case 'not-running':
      return { line: t('shared.templateInput.mock.notRunning'), tone: 'warning', act: 'start' };
    case 'no-place':
      return { line: t('shared.resolutionHint.mockNoPlace'), tone: 'warning', act: null };
    case 'unasked':
      return { line: t('shared.resolutionHint.mockUnasked'), tone: 'warning', act: null };
    case 'unreachable':
      return { line: t('shared.resolutionHint.mockUnreachable'), tone: 'warning', act: null };
    case 'no-mock':
      return { line: t('shared.resolutionHint.unset.mock'), tone: 'secondary', act: null };
  }
}
