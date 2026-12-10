/**
 * CDP attach-scope vocabulary — which tabs the debugging-protocol control
 * plane pulls into its attached set when the master switch is on.
 *
 * A user preference, shared by the `inspection.cdpScope` setting and the
 * service-worker attach reconciler. The master switch (`inspection.cdpEnabled`)
 * is the orthogonal on/off axis; this only chooses the breadth once on.
 *
 *   - `devtools` — tabs with their DevTools open (default; the original
 *     behaviour). Detaches when DevTools closes.
 *   - `active`   — the current attachable tab, follows focus, no DevTools
 *     needed. Switching to a non-attachable page (new-tab / `chrome://`)
 *     leaves the prior attachment in place rather than thrashing it.
 *   - `both`     — the union of the two.
 *
 * Explicit per-tab pins are an additive overlay on top of whichever mode is
 * selected, not a mode of their own.
 */

import * as v from 'valibot';

export const cdpScopeModeSchema = v.picklist(['devtools', 'active', 'both']);

export type CdpScopeMode = v.InferOutput<typeof cdpScopeModeSchema>;

/**
 * One attached tab in the live CDP roster, carried in the `cdp` Status
 * entry's `context.tabs`. The service worker resolves each attached tab id
 * to its title / URL / window and whether it is explicitly pinned, then
 * ships the list over the existing Status bridge — so the chrome-free
 * footer renders the roster + jump-to-tab without reaching for `chrome.*`.
 */
export const cdpRosterTabSchema = v.object({
  tabId: v.number(),
  windowId: v.number(),
  /** Zero-based position of the tab within its window — rendered 1-based as "Tab #N". */
  index: v.number(),
  title: v.string(),
  url: v.string(),
  pinned: v.boolean(),
  /**
   * Wall-clock ms just before the debugger was asked onto the tab: every
   * request this attachment watched started after it, and every request an
   * earlier one watched started before. Absent on a paused tab.
   */
  attachedAtMs: v.optional(v.number()),
});

export type CdpRosterTab = v.InferOutput<typeof cdpRosterTabSchema>;

const cdpRosterSchema = v.array(cdpRosterTabSchema);

/**
 * Read the roster out of a `cdp` Status entry's `context`. Returns `[]` for
 * an absent or malformed list, so a UI surface can render the roster
 * straight from `snapshot.cdp?.context` with no casts and no crash on a
 * stale / partial payload.
 */
export function readCdpRoster(context: Record<string, unknown> | undefined): readonly CdpRosterTab[] {
  if (!context) return [];
  const result = v.safeParse(cdpRosterSchema, context.tabs);
  return result.success ? result.output : [];
}

/**
 * Read the paused tabs out of a `cdp` Status entry's `context`: the tabs
 * the user's Cancel on the browser's debugging bar keeps out while
 * something still asks for them. Same row shape as the roster, so a surface
 * lists them the same way. Returns `[]` for an absent or malformed list.
 */
export function readCdpPausedRoster(context: Record<string, unknown> | undefined): readonly CdpRosterTab[] {
  if (!context) return [];
  const result = v.safeParse(cdpRosterSchema, context.pausedTabs);
  return result.success ? result.output : [];
}

/**
 * A network-throttle profile carried over the bridge to the service worker's
 * per-tab throttle store (`setNetworkConditions` RPC). Structurally the wire
 * twin of the engine's `CdpNetworkConditions` — kept in core so the chrome-free
 * panel can name the shape without reaching into `@openheaders/oracle`.
 * Throughputs are bytes/second; `-1` disables a cap. `null` over the wire means
 * "no throttle" (lift any active emulation).
 */
export const networkThrottleConditionsSchema = v.object({
  offline: v.boolean(),
  latencyMs: v.number(),
  downloadThroughputBps: v.number(),
  uploadThroughputBps: v.number(),
});

export type NetworkThrottleConditions = v.InferOutput<typeof networkThrottleConditionsSchema>;

/**
 * Validate an untrusted bridge payload into a {@link NetworkThrottleConditions},
 * or `null` for the "no throttle" / unparseable case. The SW handler runs this
 * before storing so a malformed profile can never reach the throttle plane.
 */
export function readNetworkThrottleConditions(raw: unknown): NetworkThrottleConditions | null {
  if (raw == null) return null;
  const result = v.safeParse(networkThrottleConditionsSchema, raw);
  return result.success ? result.output : null;
}

/**
 * Emulated CSS media state — the wire twin of the engine's `CdpEmulatedMedia`.
 * `colorScheme` / `reducedMotion` map to the matching CSS media features;
 * `print` flips the emulated media type. Every facet optional; an absent facet
 * (or `print: false`) leaves that media dimension at its real value.
 */
export const tabEmulatedMediaSchema = v.object({
  colorScheme: v.optional(v.picklist(['light', 'dark'])),
  reducedMotion: v.optional(v.picklist(['reduce', 'no-preference'])),
  print: v.optional(v.boolean()),
});

export type TabEmulatedMedia = v.InferOutput<typeof tabEmulatedMediaSchema>;

/**
 * Tab system overrides carried over the bridge to the service worker's
 * per-tab overrides store (`setTabOverrides` RPC). Structurally the wire twin of
 * the engine's `CdpSystemOverrides` — kept in core so the chrome-free panel
 * can name the shape without reaching into `@openheaders/oracle`. Every facet is
 * optional; an absent facet leaves the browser default. The UA triple
 * (`userAgent`/`acceptLanguage`/`platform`) is the on-the-wire cluster (F3a); the
 * `Emulation.*` facets (`locale`/`timezoneId`/`emulatedMedia`) are page-only
 * (F3b). `null` over the wire means "no overrides".
 */
export const tabSystemOverridesSchema = v.object({
  userAgent: v.optional(v.string()),
  acceptLanguage: v.optional(v.string()),
  platform: v.optional(v.string()),
  locale: v.optional(v.string()),
  timezoneId: v.optional(v.string()),
  emulatedMedia: v.optional(tabEmulatedMediaSchema),
});

export type TabSystemOverrides = v.InferOutput<typeof tabSystemOverridesSchema>;

/** An emulated-media struct with no pinned facet (or only `print: false`). */
function isEmptyEmulatedMedia(media: TabEmulatedMedia): boolean {
  return media.colorScheme === undefined && media.reducedMotion === undefined && media.print !== true;
}

/**
 * Validate an untrusted bridge payload into a {@link TabSystemOverrides}, or
 * `null` for the "no overrides" / unparseable case, AND for an all-empty bag so a
 * cleared-to-empty payload collapses to `null` rather than pinning an empty
 * override. An `emulatedMedia` struct that holds no pinned facet is dropped
 * first (so a media-only-then-cleared bag also collapses). The SW handler runs
 * this before storing so a malformed bag can never reach the override plane.
 */
export function readTabSystemOverrides(raw: unknown): TabSystemOverrides | null {
  if (raw == null) return null;
  const result = v.safeParse(tabSystemOverridesSchema, raw);
  if (!result.success) return null;
  const { emulatedMedia, ...rest } = result.output;
  const media = emulatedMedia !== undefined && !isEmptyEmulatedMedia(emulatedMedia) ? emulatedMedia : undefined;
  const normalized: TabSystemOverrides = media !== undefined ? { ...rest, emulatedMedia: media } : rest;
  return Object.values(normalized).some((value) => value !== undefined) ? normalized : null;
}

const cdpTabIdsSchema = v.array(v.number());

/**
 * Read the explicitly-pinned tab ids out of a `cdp` Status entry's `context`.
 * Carried independently of the attached roster so the "include this tab"
 * control reflects a pin even while inspection is off. Returns `[]` for an
 * absent or malformed payload.
 */
export function readCdpPinnedTabs(context: Record<string, unknown> | undefined): readonly number[] {
  if (!context) return [];
  const result = v.safeParse(cdpTabIdsSchema, context.pinnedTabs);
  return result.success ? result.output : [];
}

/**
 * Read the tabs on their way in out of a `cdp` Status entry's `context`:
 * an ask stands for each and the browser's handshake is under way. Returns
 * `[]` for an absent or malformed payload.
 */
export function readCdpAttachingTabs(context: Record<string, unknown> | undefined): readonly number[] {
  if (!context) return [];
  const result = v.safeParse(cdpTabIdsSchema, context.attachingTabs);
  return result.success ? result.output : [];
}

/**
 * How Debug mode stands on one tab, as the background last reported it:
 *
 *   - `off`          — the master switch is off, or nothing was reported;
 *   - `attached`     — the tab is debugged;
 *   - `attaching`    — an ask stands for it and it is on its way in;
 *   - `paused`       — the user's Cancel keeps it out;
 *   - `out-of-scope` — Debug mode is on and nothing brings this tab in.
 */
export type CdpTabStanding = 'off' | 'attached' | 'attaching' | 'paused' | 'out-of-scope';

/**
 * The one reading of a tab's standing every surface that speaks of a tab's
 * Debug mode shares. It rests on the background's report alone — never on a
 * local copy of the switch, which moves before the background has acted on
 * it — so a tab is called out of scope only when the background says Debug
 * mode is on and names the tab in none of its lists.
 */
export function readCdpTabStanding(context: Record<string, unknown> | undefined, tabId: number): CdpTabStanding {
  if (context === undefined || context.enabled === false) return 'off';
  if (readCdpRoster(context).some((tab) => tab.tabId === tabId)) return 'attached';
  if (readCdpAttachingTabs(context).includes(tabId)) return 'attaching';
  if (readCdpPausedRoster(context).some((tab) => tab.tabId === tabId)) return 'paused';
  return 'out-of-scope';
}
