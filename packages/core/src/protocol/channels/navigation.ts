/**
 * Navigation + launcher bridge RPCs — opening tabs, focusing the app,
 * the single cross-surface workspace-intent call, tab-ordinal bootstrap,
 * the delay-page bypass, and the view-mode transition RPC.
 */

import type {
  EditedRequest,
  RequestToEditAnswer,
  SendAgainAnswer,
  SendEditedAnswer,
  SentBodyAnswer,
  StreamSendAnswer,
  StreamSendMessage,
} from '../../request-lifecycle';
import type { ViewMode } from '../../types/view-mode';
import type { IntentCallerContext, WorkspaceIntent } from '../../workspace-intent';
import type { CompanionRevealTarget } from '../messages';

export interface NavigationRpc {
  // ── Tab / app launcher ─────────────────────────────────────────
  openTab: {
    req: { url: string };
    res: { success: boolean; tabId?: number; error?: string };
  };

  /**
   * The onboarding page, shown on the person's ask: the tab that already
   * holds it is brought to the front, and one is opened where none does.
   */
  openOnboardingPage: {
    req: Record<string, never>;
    res: { ok: boolean };
  };

  /**
   * Ask the connected companion desktop app (same machine, over the
   * backend wire) to front its window and reveal `target`. The SW
   * relays the frame as a `companionReveal` peer RPC and the desktop's
   * reveal plane answers; `ok: false` carries the honest reason
   * (`not-connected`, a refusal, a timeout). The caller gates the
   * affordance on LIVE loopback connection state — this RPC never
   * launches an app that isn't running.
   */
  companionReveal: {
    req: { target: CompanionRevealTarget };
    res: { ok: boolean; reason?: string };
  };

  /**
   * Workspace Intent — the single cross-surface navigation RPC.
   *
   * Every "open X in the workspace" action from popup / sidepanel /
   * devpanel (or the workspace itself, when dispatching to another
   * workspace tab) goes through this one call. The SW picks the right
   * target tab (same-window preference, see `selectTargetTab`) and
   * either delivers the intent to an existing workspace page over
   * runtime messaging (warm path) or opens a fresh tab at the intent's
   * encoded URL (cold path).
   *
   * The intent is schema-validated at the SW boundary; malformed
   * payloads are rejected without side effects. See Phase 9 spec.
   */
  openWorkspaceIntent: {
    req: { intent: WorkspaceIntent; callerContext?: IntentCallerContext };
    res:
      | { ok: true; tabId: number; windowId?: number; path: 'warm' | 'warm-fallback' | 'cold' }
      | { ok: false; reason: string };
  };

  /**
   * Tab-ordinal bootstrap for a freshly-mounted workspace page.
   *
   * Renderers don't know their own tab id, so the SW derives it from
   * `sender.tab.id` and replies with that tab's current ordinal plus
   * the global live-tab count. Called once at mount; subsequent
   * changes arrive via the `workspaceTabsChanged` broadcast.
   *
   * `ordinal` is `null` if the tab is somehow not tracked (rare —
   * happens during a race between mount and the SW's `onCreated`
   * listener). The hook falls back to rendering `Open Headers` until
   * the first broadcast fills it in.
   */
  getWorkspaceTabOrdinal: {
    req: Record<string, never>;
    res: { ordinal: number | null; count: number };
  };

  // ── Delay page ─────────────────────────────────────────────────
  'oh-delay-bypass': {
    req: { target: string };
    res: { ok: boolean };
  };

  // ── View-mode ────────────────────────────────────────────────
  // Single generic transition RPC. The SW owns persistence, toolbar
  // re-binding, and the SW-callable surface ops (Chromium sidePanel +
  // action.openPopup). The renderer drives the gesture-bound
  // surface ops in its click handler (Firefox sidebar open/close) and
  // sends this RPC fire-and-forget when the source surface is about
  // to die mid-transition.
  //
  // `source` lets the SW close the leaving surface without having to
  // diff old vs. new persisted state (the renderer knows authoritatively
  // which surface it's leaving). `null` covers external callers.
  switchViewMode: {
    req: { next: ViewMode; source: ViewMode | null; windowId?: number; tabId?: number };
    res: { opened: boolean };
  };

  // ── Tab reload ───────────────────────────────────────────────
  // Reload one tab from the background, for a surface that cannot reload
  // the tab it inspects itself (Safari's panel frame is not bound to it).
  // `bypassCache` asks for the load a forced reload makes: past the
  // browser's cache and, where the browser does so, past the site's
  // service worker.
  reloadTab: {
    req: { tabId: number; bypassCache?: boolean };
    res: { ok: boolean };
  };

  // ── Send again ───────────────────────────────────────────────
  // Have one listed request made again by the page that made it. The ask
  // names the row alone: the background sends what its own record holds.
  // `confirmed` carries the person's yes for a request that may change
  // something; without it such a request is answered `needs-asking`.
  sendRequestAgain: {
    req: { tabId: number; requestId: string; confirmed?: boolean };
    res: SendAgainAnswer;
  };

  // ── Sent body ────────────────────────────────────────────────
  // Read the body one listed request was sent with, where its record left
  // it with the debugger that watched it. The ask names the row alone.
  readSentBody: {
    req: { tabId: number; requestId: string };
    res: SentBodyAnswer;
  };

  // ── Edit and send ────────────────────────────────────────────
  // A listed request changed by hand, sent once by the page that made the
  // first one. The read names the row alone and hands back the request it
  // would be sent again as. The send names the row and carries the request as
  // changed, whose references the background fills in and which it then judges
  // before any page is asked; `confirmed` is the person's yes, as for a
  // request sent again unchanged.
  readRequestToEdit: {
    req: { tabId: number; requestId: string };
    res: RequestToEditAnswer;
  };
  sendEditedRequest: {
    req: { tabId: number; requestId: string; request: EditedRequest; confirmed?: boolean };
    res: SendEditedAnswer;
  };

  // ── Send message ─────────────────────────────────────────────
  // A message written by hand, passed on one listed socket: sent on it to
  // its server, or handed to the page as if the server had sent it. The ask
  // names the row and carries the message, read by the background as a
  // stranger's word; `confirmed` is the person's yes, without which a
  // message to the server is answered `needs-asking`.
  sendStreamMessage: {
    req: { tabId: number; requestId: string; message: StreamSendMessage; confirmed?: boolean };
    res: StreamSendAnswer;
  };
}
