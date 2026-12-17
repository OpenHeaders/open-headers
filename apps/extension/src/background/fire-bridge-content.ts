/**
 * Fire bridge (ISOLATED world) — always-on listener for rule fire events.
 *
 * Registered as a static content script via manifest.json with matches:["<all_urls>"]
 * at document_start. Runs on every page the extension has host access to,
 * whether or not any consumer is currently interested in the page.
 *
 * Listens for what the page rules' script posts (`__ohFire` and the capture
 * messages) and forwards it to the background. The background drops fires on
 * the floor for tabs that aren't being tracked, so the overhead on untracked
 * tabs is one message listener + one cheap Map lookup per fire. It runs on
 * every page: what it imports is paid there (see `tellWorker`).
 *
 * The other way it hands the same script the rules it starts from
 * (`./page-rules-relay`).
 *
 * Why postMessage and not CustomEvent: Chrome MV3 content scripts run in
 * isolated JS realms. `CustomEvent.detail` is an opaque cross-realm JS
 * object — even when the event bubbles through the shared DOM, the detail
 * property is not accessible from the other world (it comes through as
 * null or throws). `window.postMessage` is the canonical MAIN↔ISOLATED
 * channel in MV3 — it performs structured cloning of the payload, which
 * works across realms.
 */

import type { InspectorRequestSnapshot, InspectorResponseSnapshot } from '@openheaders/core/request-lifecycle';
import { tellWorker } from '@utils/bridge/tell-worker';
import { answerPageRules } from './page-rules-relay';

interface OhFirePayload {
  __ohFire: true;
  ruleUid: string;
  url: string;
  kind: string;
  t: number;
}

interface OhResponseCapturePayload {
  __ohResponseCapture: true;
  ruleUid: string;
  url: string;
  method: string;
  startedAt: number;
  served: InspectorResponseSnapshot;
  original?: InspectorResponseSnapshot;
}

interface OhRequestCapturePayload {
  __ohRequestCapture: true;
  ruleUid: string;
  url: string;
  method: string;
  startedAt: number;
  sent: InspectorRequestSnapshot;
  original?: InspectorRequestSnapshot;
}

interface OhMessageCapturePayload {
  __ohMessageCapture: true;
  ruleUid: string;
  url: string;
  t: number;
  direction: 'send' | 'receive';
  op: 'replaced' | 'dropped' | 'injected';
  eventName?: string;
  original?: string;
  delivered?: string;
}

answerPageRules();

(() => {
  window.addEventListener('message', (ev: MessageEvent) => {
    if (ev.source !== window) return;
    const data = ev.data as (
      | OhFirePayload
      | OhResponseCapturePayload
      | OhRequestCapturePayload
      | OhMessageCapturePayload
      | null
      | undefined
    ) & {
      __ohFire?: true;
      __ohResponseCapture?: true;
      __ohRequestCapture?: true;
      __ohMessageCapture?: true;
    };
    if (!data) return;
    if (data.__ohFire === true) {
      const fire = data as OhFirePayload;
      tellWorker('tabFire', { ruleUid: fire.ruleUid, url: fire.url, t: fire.t });
      return;
    }
    if (data.__ohResponseCapture === true) {
      const cap = data as OhResponseCapturePayload;
      tellWorker('tabResponseOverride', {
        ruleUid: cap.ruleUid,
        url: cap.url,
        method: cap.method,
        startedAt: cap.startedAt,
        served: cap.served,
        ...(cap.original !== undefined ? { original: cap.original } : {}),
      });
      return;
    }
    if (data.__ohRequestCapture === true) {
      const cap = data as OhRequestCapturePayload;
      tellWorker('tabRequestOverride', {
        ruleUid: cap.ruleUid,
        url: cap.url,
        method: cap.method,
        startedAt: cap.startedAt,
        sent: cap.sent,
        ...(cap.original !== undefined ? { original: cap.original } : {}),
      });
      return;
    }
    if (data.__ohMessageCapture === true) {
      const cap = data as OhMessageCapturePayload;
      tellWorker('tabMessageCapture', {
        ruleUid: cap.ruleUid,
        url: cap.url,
        t: cap.t,
        direction: cap.direction,
        op: cap.op,
        ...(cap.eventName !== undefined ? { eventName: cap.eventName } : {}),
        ...(cap.original !== undefined ? { original: cap.original } : {}),
        ...(cap.delivered !== undefined ? { delivered: cap.delivered } : {}),
      });
    }
  });
})();
