/** Tab / app-launcher + cross-surface navigation RPCs. */

import { readEditedRequest, readStreamSendMessage } from '@openheaders/core/request-lifecycle';
import type { ViewMode } from '@openheaders/core/types';
import type { IntentCallerSurface } from '@openheaders/core/workspace-intent';
import { runtime as browserRuntime, tabs } from '@utils/browser-api';
import { logger } from '@utils/logger';
import { getViewModeController } from '@/background/view-mode/controller';
import { getBrowserAPI } from '@/types/browser';
import { wsRequest } from '../../../ws-request';
import { readRequestToEdit, sendEditedRequest } from '../../net/edit-and-send';
import { sendRequestAgain } from '../../net/send-again';
import { readSentBody } from '../../net/sent-body';
import { sendStreamMessage } from '../../net/stream-send';
import { showOnboardingPage } from '../../onboarding-open';
import { openWorkspaceIntent } from '../../workspace/workspace-navigator';
import type { HandlerMap } from '../types';

export const navigationHandlers: HandlerMap = {
  openTab: ({ message, respond }) => {
    tabs.create({ url: message.url as string }, (tab: chrome.tabs.Tab) => {
      if (browserRuntime.lastError) {
        respond({ success: false, error: (browserRuntime.lastError as chrome.runtime.LastError).message });
      } else {
        respond({ success: true, tabId: tab.id });
      }
    });
    return true;
  },

  openOnboardingPage: ({ respond }) => {
    showOnboardingPage()
      .then(() => respond({ ok: true }))
      .catch((error: Error) => {
        logger.info('Navigation', 'the onboarding page was not shown:', error.message);
        respond({ ok: false });
      });
    return true;
  },

  openWorkspaceIntent: ({ message, respond }) => {
    // Focus-or-create dispatch for cross-surface workspace navigation.
    // Payload is intentionally validated inside the navigator (schema
    // at the boundary); we just forward the raw fields here.
    const payload = message as unknown as {
      intent?: unknown;
      callerContext?: {
        surface?: IntentCallerSurface;
        callerWindowId?: number;
        callerWorkspaceId?: string;
      };
    };
    openWorkspaceIntent(payload.intent, payload.callerContext ?? {})
      .then((result) => respond(result))
      .catch((err: Error) => respond({ ok: false, reason: err.message }));
    return true;
  },

  switchViewMode: ({ message, sender, respond }) => {
    const next = message.next as ViewMode;
    const source = (message.source as ViewMode | null | undefined) ?? null;
    // Fall back to the message sender's tab/window when the renderer
    // couldn't resolve them itself (sidebar surfaces sometimes can't
    // call `tabs.query` before tear-down).
    const senderWindowId = sender.tab?.windowId;
    const senderTabId = sender.tab?.id;
    const windowId = (message.windowId as number | undefined) ?? senderWindowId;
    const tabId = (message.tabId as number | undefined) ?? senderTabId;
    getViewModeController()
      .switchViewMode(next, source, { windowId, tabId })
      .then((result) => respond({ opened: result.opened }))
      .catch((error: Error) => {
        logger.info('ViewMode', 'switchViewMode rpc failed:', error.message);
        respond({ opened: false });
      });
    return true;
  },

  reloadTab: ({ message, respond }) => {
    const tabId = message.tabId;
    if (typeof tabId !== 'number' || tabId < 0) {
      respond({ ok: false });
      return true;
    }
    const browserTabs = getBrowserAPI().tabs;
    const reloaded =
      message.bypassCache === true ? browserTabs.reload(tabId, { bypassCache: true }) : browserTabs.reload(tabId);
    reloaded
      .then(() => respond({ ok: true }))
      .catch((error: Error) => {
        logger.info('Navigation', `reload of tab ${tabId} failed:`, error.message);
        respond({ ok: false });
      });
    return true;
  },

  sendRequestAgain: ({ message, respond }) => {
    // The ask names a row. What is sent comes from the background's own record of it.
    const { tabId, requestId } = message;
    if (typeof tabId !== 'number' || tabId < 0 || typeof requestId !== 'string' || requestId === '') {
      respond({ ok: false, reason: 'unknown-request' });
      return true;
    }
    sendRequestAgain(tabId, requestId, message.confirmed === true)
      .then(respond)
      .catch(() => respond({ ok: false, reason: 'unavailable' }));
    return true;
  },

  readSentBody: ({ message, respond }) => {
    // The ask names a row. What is read is the body the background's own record of it left with its debugger.
    const { tabId, requestId } = message;
    if (typeof tabId !== 'number' || tabId < 0 || typeof requestId !== 'string' || requestId === '') {
      respond({ ok: false, reason: 'unknown-request' });
      return true;
    }
    readSentBody(tabId, requestId)
      .then(respond)
      .catch(() => respond({ ok: false, reason: 'unavailable' }));
    return true;
  },

  readRequestToEdit: ({ message, respond }) => {
    // The ask names a row. What is read is the request the background's own record of it would send again.
    const { tabId, requestId } = message;
    if (typeof tabId !== 'number' || tabId < 0 || typeof requestId !== 'string' || requestId === '') {
      respond({ ok: false, reason: 'unknown-request' });
      return true;
    }
    readRequestToEdit(tabId, requestId)
      .then(respond)
      .catch(() => respond({ ok: false, reason: 'unavailable' }));
    return true;
  },

  sendEditedRequest: ({ message, respond }) => {
    // The ask names a row and carries a request changed by hand, read here as a stranger's word.
    const { tabId, requestId } = message;
    if (typeof tabId !== 'number' || tabId < 0 || typeof requestId !== 'string' || requestId === '') {
      respond({ ok: false, reason: 'unknown-request' });
      return true;
    }
    const edited = readEditedRequest(message.request);
    if (!edited) {
      respond({ ok: false, reason: 'edit-not-sendable' });
      return true;
    }
    sendEditedRequest(tabId, requestId, edited, message.confirmed === true)
      .then(respond)
      .catch(() => respond({ ok: false, reason: 'unavailable' }));
    return true;
  },

  sendStreamMessage: ({ message, respond }) => {
    // The ask names a row and carries a message written by hand, read here as a stranger's word.
    const { tabId, requestId } = message;
    if (typeof tabId !== 'number' || tabId < 0 || typeof requestId !== 'string' || requestId === '') {
      respond({ ok: false, reason: 'unknown-request' });
      return true;
    }
    const written = readStreamSendMessage(message.message);
    if (!written) {
      respond({ ok: false, reason: 'unavailable' });
      return true;
    }
    sendStreamMessage(tabId, requestId, written, message.confirmed === true)
      .then(respond)
      .catch(() => respond({ ok: false, reason: 'unavailable' }));
    return true;
  },

  companionReveal: ({ message, respond }) => {
    // Relay to the companion desktop app as a peer RPC and hand its
    // typed verdict back. The desktop's reveal plane validates the
    // target and loopback-gates; here we only surface transport
    // failures (`not-connected`, `timeout`) as honest reasons.
    wsRequest<{ ok: boolean; reason?: string }>({ type: 'companionReveal', target: message.target })
      .then((result) => respond(result))
      .catch((err: Error) => respond({ ok: false, reason: err.message }));
    return true;
  },
};
