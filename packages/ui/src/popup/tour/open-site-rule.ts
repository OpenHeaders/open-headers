import { hostBridge } from '@openheaders/core/bridge';
import type { HeaderRuleDraft } from '@openheaders/core/types';
import type { IntentCallerSurface } from '@openheaders/core/workspace-intent';
import { openWorkspace } from '@openheaders/ui/shared/workspace-intent';

/**
 * Open the workspace on a new header rule, for the site the person is on
 * where there is one: the rule's draft is handed to the background and
 * the workspace takes it by its nonce, as a rule made from the DevTools
 * panel is. Where the draft cannot be handed over, the rule opens bare.
 */
export async function openSiteRule(urlFilter: string | null, surface: IntentCallerSurface): Promise<void> {
  let draftNonce: string | undefined;
  if (urlFilter) {
    const draft: HeaderRuleDraft = { type: 'header', urlFilter };
    try {
      const stashed = await hostBridge.call('createRuleDraft', { draft });
      if (stashed.success && stashed.nonce) draftNonce = stashed.nonce;
    } catch {
      // The rule opens bare.
    }
  }
  await openWorkspace({ kind: 'create-rule', ruleType: 'header', ...(draftNonce ? { draftNonce } : {}) }, surface);
}
