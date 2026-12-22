/**
 * Send again — a listed request made once more by the page that made it.
 *
 * The ask names a row and nothing else. The request is taken from the
 * background's own record of that row, judged, and handed as data to one
 * fixed function run in the document that made it — never in whatever the
 * tab shows by then. A request that may change something is sent only on the
 * asker's word that the person said yes.
 *
 * A row names what made its request in one of two ways. A request captured
 * without the debugger carries its document's own id: the page's, or that of
 * a frame inside the page, which then makes it again. One captured by the
 * debugger carries its frame and its loader, or the dedicated worker that
 * made it, and the debugger has to be on the tab still. The tab's main frame
 * makes its request again where the tab still shows the row's loader; a frame
 * inside the page and a worker are reached by the debugger itself, the frame
 * held to its loader and the worker to its target.
 *
 * A body the record does not hold is asked of the debugger that watched the
 * request, once the document is settled, and sent only where it comes back
 * whole.
 */

import {
  type InspectorOverrideBody,
  judgeSendAgain,
  type RequestLifecycle,
  requestHeadersWrittenBy,
  type SendAgainAnswer,
  type SendAgainHostRefusal,
  type SendAgainRequest,
  type SendAgainVerdict,
  withHeldBody,
} from '@openheaders/core/request-lifecycle';
import type { MergedFire } from '@openheaders/core/rule-fire-stream';
import { buildSendAgainInjection, type FuncInjection } from '@openheaders/rule-engine/content-scripts';

export interface SendAgainDeps {
  lifecycleOf(tabId: number, requestId: string): RequestLifecycle | undefined;
  firesOf(tabId: number): readonly MergedFire[];
  /** A debugger is on the tab now. */
  debugged(tabId: number): boolean;
  isMainFrame(tabId: number, frameId: string | undefined): boolean;
  /** The id of the document the tab shows now. */
  documentShown(tabId: number): Promise<string | undefined>;
  /** The loader of the document a debugged tab shows now; none where no debugger is on the tab. */
  loaderShown(tabId: number): Promise<string | undefined>;
  /** The body a request was sent with, from the debugger that watched it; none where it hands none back. */
  heldBody(tabId: number, requestId: string): Promise<InspectorOverrideBody | null>;
  runInDocument(tabId: number, documentId: string, injection: FuncInjection): Promise<unknown>;
  /** Run in a frame the debugger reaches; rejects where the frame no longer shows the loader. */
  runInFrame(tabId: number, frameId: string, loaderId: string, injection: FuncInjection): Promise<unknown>;
  /** Run in a dedicated worker the debugger reaches; rejects where no worker with that target is watched. */
  runInWorker(tabId: number, workerTargetId: string, injection: FuncInjection): Promise<unknown>;
}

export type SendAgain = (tabId: number, requestId: string, confirmed: boolean) => Promise<SendAgainAnswer>;

/** Where a row's request was made, as what makes it again is told it. */
export type MakingPlace =
  | { readonly documentId: string }
  | { readonly frameId: string; readonly loaderId: string }
  | { readonly workerTargetId: string };

type Made =
  | { place: MakingPlace }
  | { refusal: Extract<SendAgainHostRefusal, 'not-the-page' | 'page-gone' | 'debugger-off'> };

const refused = (reason: Extract<SendAgainAnswer, { ok: false }>['reason']): SendAgainAnswer => ({ ok: false, reason });

/**
 * The request headers the rules that fired on a request wrote, in lower case.
 * A silent match wrote none: its request never reached the network.
 */
export function ruleWrittenRequestHeaders(fires: readonly MergedFire[], requestId: string): ReadonlySet<string> {
  return requestHeadersWrittenBy(
    fires
      .filter(({ record }) => record.requestId === requestId && record.evidence !== 'silent')
      .map(({ record }) => record.ruleSnapshot),
  );
}

/** What the function handed back, read as a stranger's word: it ran in the page's world. */
function readOutcome(outcome: unknown): SendAgainAnswer {
  if (typeof outcome !== 'object' || outcome === null) return refused('page-refused');
  const { sent, status } = outcome as { sent?: unknown; status?: unknown };
  if (sent !== true || typeof status !== 'number' || !Number.isInteger(status) || status < 0 || status > 999) {
    return refused('page-refused');
  }
  return { ok: true, status };
}

type Refused = { refusal: Extract<SendAgainAnswer, { ok: false }>['reason'] };

/** The row an ask names, judged: its record and the request it would be sent again as, or why not. */
export function judgedRow(
  deps: SendAgainDeps,
  tabId: number,
  requestId: string,
): { lifecycle: RequestLifecycle; verdict: Extract<SendAgainVerdict, { kind: 'send' }> } | Refused {
  const lifecycle = deps.lifecycleOf(tabId, requestId);
  if (!lifecycle) return { refusal: 'unknown-request' };
  const verdict = judgeSendAgain(lifecycle, ruleWrittenRequestHeaders(deps.firesOf(tabId), requestId));
  return verdict.kind === 'refuse' ? { refusal: verdict.reason } : { lifecycle, verdict };
}

/** What made a row's request, where the tab still holds it. */
export async function placeThatMade(deps: SendAgainDeps, lifecycle: RequestLifecycle): Promise<Made> {
  const { tabId, documentId, frameDocumentId, loaderId, frameId, workerTargetId } = lifecycle;
  if (documentId !== undefined) return { place: { documentId } };
  if (frameDocumentId !== undefined) return { place: { documentId: frameDocumentId } };
  if (loaderId === undefined && workerTargetId === undefined) return { refusal: 'not-the-page' };
  if (!deps.debugged(tabId)) return { refusal: 'debugger-off' };
  if (workerTargetId !== undefined) return { place: { workerTargetId } };
  if (loaderId === undefined) return { refusal: 'not-the-page' };
  if (!deps.isMainFrame(tabId, frameId)) {
    return frameId !== undefined ? { place: { frameId, loaderId } } : { refusal: 'not-the-page' };
  }
  // The document is read before the loader: a page that arrives between the two fails one of them.
  const shown = await deps.documentShown(tabId);
  if (shown === undefined || (await deps.loaderShown(tabId)) !== loaderId) return { refusal: 'page-gone' };
  return { place: { documentId: shown } };
}

/**
 * The request a row would be sent again as, its body whole, and the place to
 * send it from. A body the record does not hold is asked of the debugger
 * once the place is settled.
 */
export async function requestWithItsBody(
  deps: SendAgainDeps,
  tabId: number,
  requestId: string,
  lifecycle: RequestLifecycle,
  verdict: Extract<SendAgainVerdict, { kind: 'send' }>,
): Promise<{ place: MakingPlace; request: SendAgainRequest } | Refused> {
  const made = await placeThatMade(deps, lifecycle);
  if ('refusal' in made) {
    // A body its debugger held went with that debugger: Debug mode turned on again would not bring it back.
    const bodyGone = made.refusal === 'debugger-off' && verdict.heldBodyBytes !== undefined;
    return { refusal: bodyGone ? 'body-not-kept' : made.refusal };
  }
  if (verdict.heldBodyBytes === undefined) return { place: made.place, request: verdict.request };
  const held = await deps.heldBody(tabId, requestId);
  const request = held === null ? undefined : withHeldBody(verdict.request, held, verdict.heldBodyBytes);
  return request ? { place: made.place, request } : { refusal: 'body-not-kept' };
}

/** Run the fixed function with one request where the first was made, and read what it hands back. */
export async function runInItsPlace(
  deps: SendAgainDeps,
  tabId: number,
  place: MakingPlace,
  request: SendAgainRequest,
): Promise<SendAgainAnswer> {
  const injection = buildSendAgainInjection(request);
  let outcome: unknown;
  try {
    if ('documentId' in place) outcome = await deps.runInDocument(tabId, place.documentId, injection);
    else if ('workerTargetId' in place) outcome = await deps.runInWorker(tabId, place.workerTargetId, injection);
    else outcome = await deps.runInFrame(tabId, place.frameId, place.loaderId, injection);
  } catch {
    // Nothing answers there any more: the document is no longer in the tab, or the worker has ended.
    return refused('workerTargetId' in place ? 'worker-gone' : 'page-gone');
  }
  return readOutcome(outcome);
}

export function createSendAgain(deps: SendAgainDeps): SendAgain {
  return async (tabId, requestId, confirmed) => {
    const row = judgedRow(deps, tabId, requestId);
    if ('refusal' in row) return refused(row.refusal);
    if (!row.verdict.safeMethod && !confirmed) return refused('needs-asking');
    const ready = await requestWithItsBody(deps, tabId, requestId, row.lifecycle, row.verdict);
    if ('refusal' in ready) return refused(ready.refusal);
    return runInItsPlace(deps, tabId, ready.place, ready.request);
  };
}
