/** Per-tab telemetry + active-rules RPCs. */

import type { InspectorRequestSnapshot, InspectorResponseSnapshot } from '@openheaders/core/request-lifecycle';
import { messageCaptureSource } from '../../../correlator-host/message-capture-source';
import { overrideEventSource } from '../../../correlator-host/override-source';
import { recordFiresForReport } from '../../../rule-engine-driver/fire-recorder';
import { getActiveRulesForTab, readPageResources } from '../../request-tracker';
import { getTabSnapshot } from '../../tab-telemetry';
import { isTrackableUrl } from '../../url-utils';
import type { HandlerMap } from '../types';

export const telemetryHandlers: HandlerMap = {
  // Answered by what is known. What the page alone knows comes a moment later,
  // and `trackedUrlsUpdated` with it.
  getActiveRulesForTab: ({ message, respond, ctx }) => {
    const tabId = message.tabId as number | undefined;
    const tabUrl = message.tabUrl as string;
    respond({ activeRules: getActiveRulesForTab(tabId, tabUrl).activeRules });
    if (typeof tabId === 'number' && isTrackableUrl(tabUrl)) void readPageResources(tabId, ctx.updateBadgeCallback);
  },

  getTabTelemetry: ({ message, respond }) => {
    const tabId = message.tabId as number;
    respond(getTabSnapshot(tabId));
  },

  tabFire: ({ message, sender, respond }) => {
    const tabId = sender.tab?.id;
    if (typeof tabId === 'number') {
      recordFiresForReport(tabId, message.ruleUid as string, message.url as string, message.t as number);
    }
    respond({ success: true });
  },

  // Page-relayed two-sided response capture (a response rule's served / original
  // bytes). The injection wrapper holds both at the moment it acts and relays
  // them here; the heuristic correlator joins by `(url, method, start)` since
  // the page never knows the requestId. `sender.tab.id` is the request's tab.
  tabResponseOverride: ({ message, sender, respond }) => {
    const tabId = sender.tab?.id;
    if (typeof tabId === 'number') {
      const original = message.original as InspectorResponseSnapshot | undefined;
      overrideEventSource.push({
        tabId,
        url: message.url as string,
        method: (message.method as string) || 'GET',
        startedAtMs: message.startedAt as number,
        response: {
          ruleUid: message.ruleUid as string,
          served: message.served as InspectorResponseSnapshot,
          ...(original !== undefined ? { original } : {}),
        },
      });
    }
    respond({ success: true });
  },

  // Page-relayed ws frame / sse event capture — the wrappers report each
  // message they replaced/dropped/injected. The pipeline joins it to the
  // open stream's lifecycle by `(tabId, url, time window)`.
  tabMessageCapture: ({ message, sender, respond }) => {
    const tabId = sender.tab?.id;
    if (typeof tabId === 'number') {
      messageCaptureSource.push({
        tabId,
        url: message.url as string,
        capture: {
          ruleUid: message.ruleUid as string,
          direction: message.direction as 'send' | 'receive',
          op: message.op as 'replaced' | 'dropped' | 'injected',
          atMs: message.t as number,
          ...(message.eventName !== undefined ? { eventName: message.eventName as string } : {}),
          ...(message.original !== undefined ? { original: message.original as string } : {}),
          ...(message.delivered !== undefined ? { delivered: message.delivered as string } : {}),
        },
      });
    }
    respond({ success: true });
  },

  // Page-relayed two-sided request-body capture (sent / original). The
  // request-side twin of `tabResponseOverride`.
  tabRequestOverride: ({ message, sender, respond }) => {
    const tabId = sender.tab?.id;
    if (typeof tabId === 'number') {
      const original = message.original as InspectorRequestSnapshot | undefined;
      overrideEventSource.push({
        tabId,
        url: message.url as string,
        method: (message.method as string) || 'GET',
        startedAtMs: message.startedAt as number,
        request: {
          ruleUid: message.ruleUid as string,
          sent: message.sent as InspectorRequestSnapshot,
          ...(original !== undefined ? { original } : {}),
        },
      });
    }
    respond({ success: true });
  },
};
