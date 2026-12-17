/** The part on requests: `fetch` and XHR. */

import { joinPageRules, once } from './part';
import { patchFetch } from './patch-fetch';
import { patchXhr } from './patch-xhr';
import { createRequestRules } from './request-rules';

export function joinRequestRules(): void {
  joinPageRules('requests', (tools) => {
    const rules = createRequestRules(tools);
    const patch = once(() => {
      patchFetch(rules, tools.hold);
      patchXhr(rules, tools.hold);
    });
    return { replace: rules.replace, any: rules.any, patch };
  });
}
