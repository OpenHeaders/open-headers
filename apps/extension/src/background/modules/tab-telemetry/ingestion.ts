/**
 * Fire ingestion — observed (webRequest) and scriptable (fire-bridge /
 * CDP binding) fire intake: dedup, the deferred-type fallback buffer,
 * scriptable-wins suppression, network-identity adoption, and the
 * append path that feeds counters + LRU uniques + the fire ring.
 */

import type { Evidence, RequestRecord, Rule } from '@openheaders/core/types';
import { matchRuleUrl } from '@openheaders/core/utils';
import { getRules } from '@openheaders/oracle/entity/rule-store';
import { getResolvedRules } from '@openheaders/oracle/rule-engine/variables-resolver';
import { logger } from '@utils/logger';
import type { ShadowAttribution } from '../rules/shadow-arbitration';
import {
  emitFire,
  emitSilentMatch,
  FALLBACK_WINDOW_MS,
  fallbackKey,
  MAX_FIRES_PER_TAB,
  MAX_PENDING_OBSERVATIONS,
  MAX_UNIQUE_URLS_PER_RULE,
  normalizeForAttribution,
  type TabState,
  tabs,
} from './state';
import type { ObservedFireMeta, ScriptableFireMeta } from './types';

function touchUnique(state: TabState, record: RequestRecord): void {
  let byUrl = state.uniquesByRule.get(record.ruleUid);
  if (!byUrl) {
    byUrl = new Map();
    state.uniquesByRule.set(record.ruleUid, byUrl);
  }
  const key = normalizeForAttribution(record.url);
  if (byUrl.has(key)) {
    // Re-insert to move to the tail of the LRU ordering. Upgrade evidence
    // to the highest tier we've seen for this (rule, url) pair.
    const existing = byUrl.get(key)!;
    const upgraded: RequestRecord = { ...record, evidence: upgradeEvidence(existing.evidence, record.evidence) };
    byUrl.delete(key);
    byUrl.set(key, upgraded);
    return;
  }
  byUrl.set(key, record);
  if (byUrl.size > MAX_UNIQUE_URLS_PER_RULE) {
    const oldest = byUrl.keys().next().value;
    if (oldest !== undefined) byUrl.delete(oldest);
  }
}

function upgradeEvidence(a: Evidence, b: Evidence): Evidence {
  // Ordering: confirmed > matched > matched-fallback > silent. Silent
  // records never reach this function today (they're populated outside
  // tab-telemetry via `ActiveRule.silentRecords`), but the map must
  // cover every `Evidence` value or TypeScript rejects the Record.
  const rank: Record<Evidence, number> = { confirmed: 3, matched: 2, 'matched-fallback': 1, silent: 0 };
  return rank[a] >= rank[b] ? a : b;
}

export function appendFire(state: TabState, record: RequestRecord): void {
  // A match no rule acted on is told, never counted.
  if (record.evidence === 'silent') {
    emitSilentMatch(state.tabId, record);
    return;
  }
  state.fires.push(record);
  if (state.fires.length > MAX_FIRES_PER_TAB) {
    state.fires.shift();
  }
  state.counters.set(record.ruleUid, (state.counters.get(record.ruleUid) ?? 0) + 1);
  touchUnique(state, record);
  emitFire(state.tabId, record);
}

function isScriptableSuppressed(state: TabState, key: string, now: number): boolean {
  const expiry = state.recentScriptable.get(key);
  if (expiry === undefined) return false;
  if (expiry <= now) {
    state.recentScriptable.delete(key);
    return false;
  }
  return true;
}

/**
 * Record an observed (webRequest) fire. Gate behavior:
 *
 *   - Main-frame requests are buffered in `pendingFires` until
 *     `onPageCommit` lands with a matching requestId chain.
 *   - Sub-resource requests for non-deferred rule types are appended
 *     immediately with evidence='matched'.
 *   - Sub-resource requests for deferred rule types (rule types that might
 *     also emit a scriptable fire) are buffered for FALLBACK_WINDOW_MS. A
 *     matching scriptable fire drains the buffer (scriptable wins, no count).
 *     If the timer fires first, the record is promoted with
 *     evidence='matched-fallback'.
 *   - Of a rule only the page's script can carry out, the observation is kept for
 *     the report alone and never counted by itself.
 *
 * Deduped by `(ruleUid, requestId)` so redirect re-observation doesn't
 * double-count. No-op for untracked tabs.
 */
export function recordObservedFire(
  tabId: number,
  ruleUid: string,
  url: string,
  requestId: string,
  t: number,
  meta: ObservedFireMeta,
): void {
  const state = tabs.get(tabId);
  if (!state) return;

  const dedupKey = `${ruleUid}:${requestId}`;
  if (state.seen.has(dedupKey)) return;
  state.seen.add(dedupKey);

  const record: RequestRecord = {
    ruleUid,
    url,
    pattern: meta.pattern,
    resourceType: meta.resourceType,
    t,
    evidence: 'matched',
    requestId,
    ...(meta.shadowedBy ? { shadowedBy: meta.shadowedBy } : {}),
  };

  // Main-frame requests flow through the chain buffer. The 500ms fallback
  // doesn't apply here — main-frame navigations are already gated by commit
  // attribution, which is a much stronger signal than a wall-clock timer.
  if (meta.resourceType === 'main_frame') {
    state.pendingFires.push({ requestId, record, ...(meta.commitGated ? { commitGated: true } : {}) });
    return;
  }

  const normalized = normalizeForAttribution(url);
  const key = fallbackKey(ruleUid, normalized);

  // A scriptable fire already won for this (rule, url) — drop the observed.
  if (isScriptableSuppressed(state, key, t)) return;

  if (!meta.deferred) {
    // Pure-DNR rule type — no scriptable channel exists for it. Record now.
    appendFire(state, record);
    return;
  }

  // Deferred path — buffer the observed fire for up to FALLBACK_WINDOW_MS.
  // If a prior pending exists for the same key (unusual — same rule+URL
  // observed twice in <500ms without a scriptable drain), replace it so the
  // most recent record wins on promotion.
  const prior = state.pendingFallback.get(key);
  if (prior) clearTimeout(prior.timer);

  if (meta.isProvenByReport) {
    state.pendingFallback.delete(key);
    state.pendingFallback.set(key, { record });
    dropOldestObservation(state);
    return;
  }

  const timer = setTimeout(() => {
    const current = tabs.get(tabId);
    if (!current) return;
    const entry = current.pendingFallback.get(key);
    if (!entry) return;
    current.pendingFallback.delete(key);
    const evidence = entry.record.evidence === 'silent' ? 'silent' : 'matched-fallback';
    appendFire(current, { ...entry.record, evidence });
  }, FALLBACK_WINDOW_MS);

  state.pendingFallback.set(key, { record, timer });
}

function dropOldestObservation({ pendingFallback }: TabState): void {
  if (pendingFallback.size <= MAX_PENDING_OBSERVATIONS) return;
  for (const [key, { timer }] of pendingFallback) {
    if (timer !== undefined) continue;
    pendingFallback.delete(key);
    return;
  }
}

/**
 * Record a fire the debugger's interception reports: it carries the request's
 * own identity, so it waits for no second opinion. One per (rule, request), as
 * an observed fire. A page's own document waits for its commit, which may also
 * have come first. No-op for untracked tabs.
 */
export function recordNetworkFire(tabId: number, record: RequestRecord): void {
  const state = tabs.get(tabId);
  if (!state) return;
  const { requestId, ruleUid, resourceType } = record;
  if (requestId !== undefined) {
    const dedupKey = `${ruleUid}:${requestId}`;
    if (state.seen.has(dedupKey)) return;
    state.seen.add(dedupKey);
    if (resourceType === 'main_frame' && !state.pageRequestIds.has(requestId)) {
      state.pendingFires.push({ requestId, record });
      return;
    }
  }
  appendFire(state, record);
}

/** Take a landed record out of the counts, and out of its rule's addresses where it is their latest. */
function uncount(state: TabState, record: RequestRecord): void {
  const left = (state.counters.get(record.ruleUid) ?? 0) - 1;
  if (left > 0) state.counters.set(record.ruleUid, left);
  else state.counters.delete(record.ruleUid);

  const byUrl = state.uniquesByRule.get(record.ruleUid);
  const key = normalizeForAttribution(record.url);
  if (!byUrl || byUrl.get(key)?.requestId !== record.requestId) return;
  let earlier: RequestRecord | undefined;
  for (const fire of state.fires) {
    if (fire.ruleUid === record.ruleUid && normalizeForAttribution(fire.url) === key) earlier = fire;
  }
  if (earlier) byUrl.set(key, earlier);
  else byUrl.delete(key);
  if (byUrl.size === 0) state.uniquesByRule.delete(record.ruleUid);
}

/**
 * The request was answered with nothing sent to the network, so what was
 * observed of it is a match no rule acted on. `isHeldBack` names the rules
 * the network alone carries out: a record of one of them leaves the counts
 * and is told again as `silent`, and one still waiting lands as `silent`. A
 * report of the page's own script, or of the interception, stands. No-op for
 * untracked tabs.
 */
export function recordAnsweredOffNetwork(
  tabId: number,
  requestId: string,
  isHeldBack: (ruleUid: string) => boolean,
): void {
  const state = tabs.get(tabId);
  if (!state) return;
  const isTakenBack = (record: RequestRecord): boolean =>
    record.requestId === requestId &&
    (record.evidence === 'matched' || record.evidence === 'matched-fallback') &&
    isHeldBack(record.ruleUid);

  for (const pending of state.pendingFires) {
    if (isTakenBack(pending.record)) pending.record = { ...pending.record, evidence: 'silent' };
  }
  for (const entry of state.pendingFallback.values()) {
    if (entry.timer !== undefined && isTakenBack(entry.record)) entry.record = { ...entry.record, evidence: 'silent' };
  }

  const landed = state.fires.filter(isTakenBack);
  if (landed.length === 0) return;
  state.fires = state.fires.filter((fire) => !landed.includes(fire));
  for (const fire of landed) {
    uncount(state, fire);
    emitSilentMatch(tabId, { ...fire, evidence: 'silent' });
  }
}

/**
 * Network identity for a scriptable fire — the `requestId` (and the
 * observed resource type) of the webRequest/CDP observation the in-page
 * confirmation corresponds to. Looked up in adoption order: the drained
 * fallback record, the pending main-frame buffer, then the promoted fire
 * log (a confirmation arriving after the fallback window). Without it
 * the confirmed record has no row to attach to in the inspector; with
 * it, the panel-side merge upgrades the request's own fire to ground
 * truth. `null` when no observation exists for this (rule, url).
 */
function adoptNetworkIdentity(
  state: TabState,
  ruleUid: string,
  normalizedUrl: string,
  drained: RequestRecord | undefined,
): Pick<RequestRecord, 'requestId' | 'resourceType'> | null {
  if (drained?.requestId) return { requestId: drained.requestId, resourceType: drained.resourceType };
  for (const p of state.pendingFires) {
    if (p.record.ruleUid === ruleUid && normalizeForAttribution(p.record.url) === normalizedUrl) {
      return { requestId: p.requestId, resourceType: p.record.resourceType };
    }
  }
  for (let i = state.fires.length - 1; i >= 0; i--) {
    const f = state.fires[i];
    if (f.ruleUid === ruleUid && f.requestId && normalizeForAttribution(f.url) === normalizedUrl) {
      return { requestId: f.requestId, resourceType: f.resourceType };
    }
  }
  return null;
}

/**
 * Record a scriptable fire reported by the in-page fire-bridge. Always
 * attributed to the current tab's page. If a matching observed fire is
 * currently buffered in `pendingFallback`, the scriptable drains it so the
 * same action isn't counted twice. A short suppression window is set so a
 * late observed fire for the same (rule, url) within the window is also
 * dropped. The confirmed record adopts the network identity of the
 * observation it corresponds to (see `adoptNetworkIdentity`). No-op for
 * untracked tabs.
 */
export function recordScriptableFire(
  tabId: number,
  ruleUid: string,
  url: string,
  t: number,
  meta: ScriptableFireMeta,
): void {
  const state = tabs.get(tabId);
  if (!state) return;

  const normalized = normalizeForAttribution(url);
  const key = fallbackKey(ruleUid, normalized);

  // Drain any pending observed fallback for this key — scriptable is ground
  // truth for the action, so the observed shadow doesn't count.
  const pending = state.pendingFallback.get(key);
  if (pending) {
    clearTimeout(pending.timer);
    state.pendingFallback.delete(key);
  }

  // Suppress any late observed fire for this key within the window,
  // stretched by however long the wrapper holds the request back before
  // the network layer can observe it (delay rules).
  state.recentScriptable.set(key, t + FALLBACK_WINDOW_MS + (meta.suppressForMs ?? 0));

  const identity = adoptNetworkIdentity(state, ruleUid, normalized, pending?.record);
  const record: RequestRecord = {
    ruleUid,
    url,
    pattern: meta.pattern,
    resourceType: identity?.resourceType ?? meta.resourceType,
    t,
    evidence: 'confirmed',
    ...(identity ? { requestId: identity.requestId } : {}),
    ...(meta.shadowedBy ? { shadowedBy: meta.shadowedBy } : {}),
  };
  appendFire(state, record);
}

/**
 * Record a scriptable fire reported by an in-page wrapper, resolving the URL
 * pattern it matched. The single intake for both delivery channels: the
 * page script's port (`tabFire`) on un-armed tabs, and the private
 * `Runtime.addBinding` channel (E4) on CDP-attached tabs. Always attributed
 * `xmlhttprequest` (these are fetch/XHR/ws/sse wrappers); a no-pattern match
 * falls back to `*`. `shadowedBy` carries the arbitration verdict computed
 * by the caller (fire-recorder) — this module records, it never arbitrates.
 * No-op for untracked tabs.
 */
export function recordReportedFire(
  tabId: number,
  ruleUid: string,
  url: string,
  t: number,
  shadowedBy?: ShadowAttribution,
): void {
  logger.info('TabFire', `tab ${tabId} scriptable ${ruleUid} ${url}`);
  const rule = findReportedRule(ruleUid);
  const pattern = (rule && matchRuleUrl(url, rule)) ?? '*';
  // A delay wrapper fires when the page issues the request but holds it
  // back for delayMs before the network layer can observe it — the
  // scriptable-wins suppression must span that gap. 5000 mirrors the
  // wrapper's own clamp.
  const suppressForMs = rule?.type === 'delay' ? Math.max(0, Math.min(rule.action.delayMs, 5000)) : 0;
  recordScriptableFire(tabId, ruleUid, url, t, {
    pattern,
    resourceType: 'xmlhttprequest',
    suppressForMs,
    ...(shadowedBy ? { shadowedBy } : {}),
  });
}

/** Resolve a reported rule uid against the resolved-rules pool — raw
 *  `{{VAR}}` URL tokens never match a real request URL — falling through
 *  to the raw store before the first compile. */
function findReportedRule(ruleUid: string): Rule | undefined {
  const resolved = getResolvedRules();
  const pool = resolved.length > 0 ? resolved : getRules();
  return pool.find((r) => r.uid === ruleUid);
}
