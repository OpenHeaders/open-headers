/**
 * Edit and send — a listed request changed by hand, sent once by the page
 * that made the first one.
 *
 * Two asks, each naming a row. The first reads the request that row would be
 * sent again as, its body whole, for the editor that changes it. The second
 * carries the changed request: its references are filled in as a Send fills
 * them, what that made of it is judged as a stranger's word, and it is sent
 * only in the document that made the row's own request, by the same fixed
 * function "Send again" runs. A row that cannot be sent again is neither
 * read nor sent from.
 *
 * A changed request that may change something is sent only on the asker's
 * word that the person said yes, as an unchanged one is.
 */

import {
  type EditedRequest,
  judgeEditedRequest,
  type RequestToEditAnswer,
  type SendEditedAnswer,
} from '@openheaders/core/request-lifecycle';
import type { FillReferences } from './edited-request-references';
import { documentThatMade, judgedRow, requestWithItsBody, runInItsDocument, type SendAgainDeps } from './send-again';

export interface EditAndSend {
  /** The request a row would be sent again as. */
  read(tabId: number, requestId: string): Promise<RequestToEditAnswer>;
  /** `confirmed` is the person's yes for a changed request that may change something. */
  send(tabId: number, requestId: string, edited: EditedRequest, confirmed: boolean): Promise<SendEditedAnswer>;
}

export function createEditAndSend(deps: SendAgainDeps, fillReferences: FillReferences): EditAndSend {
  return {
    read: async (tabId, requestId) => {
      const row = judgedRow(deps, tabId, requestId);
      if ('refusal' in row) return { ok: false, reason: row.refusal };
      const ready = await requestWithItsBody(deps, tabId, requestId, row.lifecycle, row.verdict);
      if ('refusal' in ready) return { ok: false, reason: ready.refusal };
      return { ok: true, request: ready.request };
    },

    send: async (tabId, requestId, edited, confirmed) => {
      const row = judgedRow(deps, tabId, requestId);
      if ('refusal' in row) return { ok: false, reason: row.refusal };
      const filled = await fillReferences(edited);
      if ('refusal' in filled) return { ok: false, reason: 'references-refused', message: filled.refusal };
      const verdict = judgeEditedRequest(filled.request, row.verdict.request);
      if (verdict.kind === 'refuse') return { ok: false, reason: verdict.reason };
      if (!verdict.safeMethod && !confirmed) return { ok: false, reason: 'needs-asking' };
      const made = await documentThatMade(deps, row.lifecycle);
      if ('refusal' in made) return { ok: false, reason: made.refusal };
      const answer = await runInItsDocument(deps, tabId, made.documentId, verdict.request);
      if (!answer.ok) return answer;
      filled.sent();
      return {
        ok: true,
        status: answer.status,
        url: verdict.request.url,
        ...(filled.sentAsWritten !== undefined ? { sentAsWritten: filled.sentAsWritten } : {}),
      };
    },
  };
}
