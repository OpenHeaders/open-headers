/**
 * The presses on a workspace's offline fallback order: the list ranked
 * anew and one host taken off it, each through the write client its
 * control calls. A host puts itself on the list; here who holds
 * everything ranks two hosts into it first.
 */

import type { LiveFallbackPriorityMember } from '@openheaders/core/types';
import {
  applyFallbackPriorityPrune,
  applyFallbackPriorityReorder,
} from '@openheaders/ui/shared/sync/live-fallback-priority-write-client';
import { landed, type ProofSlice } from './proof';

const FIRST: LiveFallbackPriorityMember = { principalId: 'host-first', order: 0, label: 'John Doe’s browser' };
const SECOND: LiveFallbackPriorityMember = { principalId: 'host-second', order: 1, label: 'John Doe’s laptop' };

export const FALLBACK_ORDER_PROOFS = {
  'fallback-order.move': async (page) => {
    landed(await applyFallbackPriorityReorder([FIRST, SECOND], page.writeOptions()));
    return () => applyFallbackPriorityReorder([SECOND, FIRST], page.writeOptions());
  },
  'fallback-order.remove': async (page) => {
    landed(await applyFallbackPriorityReorder([FIRST, SECOND], page.writeOptions()));
    return () => applyFallbackPriorityPrune(SECOND.principalId, page.writeOptions());
  },
} satisfies ProofSlice;
