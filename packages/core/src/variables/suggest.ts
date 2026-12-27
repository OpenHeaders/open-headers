/**
 * Variable-reference suggestion engine — pure, platform-agnostic.
 *
 * Feeds both the line-input popover (AntD `Mentions`) and the Monaco
 * completion provider. Splits into two functions so callers can cache
 * the full candidate list and re-filter on every keystroke without
 * re-walking their stores:
 *
 *   1. {@link buildSuggestions} — walk the registries once, produce
 *      every candidate tagged with scope + preview + priority.
 *   2. {@link filterSuggestions} — apply whatever the user typed after
 *      the most recent `{{`, sort by match quality, return display
 *      order.
 *
 * The engine's scope catalogue mirrors the resolver's — any new
 * namespace added to `SCOPE_NAMESPACES` should get an arm here. Scope
 * priority follows the resolver walk order (vault > env > collection >
 * workspace > live > step > mock > file > dynamic).
 *
 * Pure function — no I/O, no React, no framework deps. See
 * the variable-autocomplete plan for the full design.
 */

import type { LiveReferenceState } from '../live/reference-state';
import { CALL_MEMBER_FORMS, type CallMemberKind, callMemberTakesName, parseCallMember } from '../mock/call';
import type { MockReferenceState, ReferencedMock } from '../mock/reference-state';
import { formatSecretLocator } from '../secret-providers/locator';
import type { SecretLocator, SecretProviderId } from '../types';
import { DYNAMIC_GENERATORS } from './dynamic';
import { CALL_NAMESPACE, MOCK_NAMESPACE, parseReference, type ScopeNamespace } from './namespaces';

// ── Types: the scope universe the engine knows about ──────────────

/**
 * Every namespace the suggester can offer. `file` is treated as
 * reserved here (shown disabled with a "coming soon" subtitle) until
 * the file-blob registry ships. `call` and `mock` are no scopes of the
 * user's: `call` is offered only where the site says it stands in a
 * mock's answer, `mock` only where the registries hold the mocks'
 * states — where a request is written.
 */
export type SuggestionScope = ScopeNamespace | typeof CALL_NAMESPACE | typeof MOCK_NAMESPACE;

// ── Types: the context a mount site supplies ──────────────────────

/**
 * Input-site context controlling what scopes are offered and how
 * previews are rendered. One instance per editor surface (rule editor,
 * request editor, workflow-step editor, variable-table cell).
 *
 * Defaults: every scope allowed except those implicitly gated
 * (`collection` requires `collectionId`; `step` requires
 * `workflowStep`). `allowed` lets mount sites explicitly gate scopes
 * off (e.g. a password field that shouldn't suggest anything).
 */
export interface SuggestionContext {
  /** When set, `collection.*` suggestions come from this collection's
   *  variables. Omitted → `collection` scope is hidden. */
  collectionId?: string;
  /** When set, `step.*` suggestions include captures from steps
   *  strictly BEFORE `currentStepIndex`. Omitted → `step` scope is
   *  hidden. */
  workflowStep?: {
    workflowUid: string;
    currentStepIndex: number;
    steps: ReadonlyArray<{
      id: string;
      captures: ReadonlyArray<{ name: string }>;
    }>;
  };
  /** Set where the field stands in a mock's answer: `call.*` is
   *  offered there, and a reference to a value of the call reads as
   *  valid. Omitted → `call` scope is hidden. */
  mockAnswer?: boolean;
  /** Per-scope override. `false` hides the scope entirely; `true`
   *  forces it on if allowed by implicit gating. Omitted → each scope
   *  is offered when its implicit gate passes. */
  allowed?: Partial<Record<SuggestionScope, boolean>>;
  /** Mask every preview regardless of scope defaults — e.g. for a
   *  field whose host screen is known to be shared. */
  maskAll?: boolean;
}

// ── Types: registry entries callers hand in ───────────────────────

export interface VariableEntry {
  name: string;
  value: string;
  type?: 'default' | 'secret';
  /** Absent means enabled. Disabled rows still surface (marked +
   *  deprioritized) so the user can discover and re-enable them; the
   *  resolver skips them, so a picked reference resolves unset until
   *  the row is re-enabled. */
  enabled?: boolean;
}

/**
 * Vault entries supplied to the suggester. Mirrors the discriminated
 * union on `VaultSecret` — `string` rows preview their value (masked),
 * `totp` rows preview a "TOTP code" badge so users see at a glance that
 * `{{vault.X}}` will resolve to a freshly-computed code each fire.
 *
 * The TOTP seed is intentionally absent from this surface. The
 * suggester runs in renderer contexts (popovers, Monaco) that should
 * never see seed material; the resolver produces codes from the seed
 * one layer down where the precomputed `TotpRegistry` lives.
 *
 * `client-certificate` rows are accepted (callers pass the raw vault
 * list) but never suggested — they are not template-resolvable, so no
 * PEM field crosses this surface either.
 *
 * `secret-manager` rows preview the provider id + the reference in the
 * provider's native idiom (never a resolved value — the value only
 * exists transiently at consume time).
 */
export type VaultSecretEntry =
  | { kind: 'string'; name: string; value: string }
  | { kind: 'totp'; name: string; algorithm: string; digits: number; period: number; issuer?: string }
  | { kind: 'client-certificate'; name: string }
  | { kind: 'secret-manager'; name: string; locator: SecretLocator };

export interface EnvironmentEntry {
  uid: string;
  name: string;
  variables: ReadonlyArray<VariableEntry>;
}

export interface CollectionEntry {
  uid: string;
  variables: ReadonlyArray<VariableEntry>;
}

/**
 * Snapshot of every user-scoped registry the suggester reads. Pull
 * from the same stores that feed the resolver — one source of truth.
 *
 * `step` has no registry: its suggestions come directly from
 * {@link SuggestionContext.workflowStep}. `dynamic` needs no registry —
 * its catalog is the built-in generator list. `file` is
 * reserved/disabled in v1 (shown with a "coming soon" subtitle).
 */
export interface SuggestionRegistries {
  vault: ReadonlyArray<VaultSecretEntry>;
  environments: ReadonlyArray<EnvironmentEntry>;
  /** Active env uid. Entries from this env win over the default fallback. */
  activeEnvironmentId: string | null;
  /** Default env uid — falls back when the active env lacks a name.
   *  `null` disables the fallback. */
  defaultEnvironmentId: string | null;
  collections: ReadonlyArray<CollectionEntry>;
  workspaceVariables: ReadonlyArray<VariableEntry>;
  /** Where every live variable stands, by its name: one with no value yet
   *  is offered too, saying what it waits for. */
  liveStates: ReadonlyMap<string, LiveReferenceState>;
  /** Where every mock of the workspace stands, by its key — `null`
   *  where no request is written. Presence is the signal, as it is for
   *  the resolver's own registry: no rows are offered without it. */
  mockStates: ReadonlyMap<string, MockReferenceState<ReferencedMock>> | null;
}

// ── Types: output ─────────────────────────────────────────────────

/**
 * Preview-row shape. The UI decides how to render each kind:
 *   - `value` — show `value`, mask by default if `masked`.
 *   - `stale` — same as `value` but badge the row as stale so the
 *     user knows the backing workflow is past its expiry.
 *   - `reserved` — the scope isn't available yet; show `subtitle` and
 *     disable the row. Picking inserts the literal text anyway so the
 *     user's intent isn't lost; the resolver emits `reserved-namespace`
 *     at runtime.
 *   - `namespace` — an empty-but-usable scope, surfaced so the scope
 *     stays discoverable; show `subtitle`. Picking scaffolds
 *     `{{scope.}}` with the caret left inside (see the input's
 *     insert handler).
 *   - `live-state` — a live variable that holds no value: the preview
 *     carries where it stands, and the UI says it in the words the
 *     reference's own popover uses.
 *   - `mock-state` — a mock of the workspace: the preview carries where
 *     it stands, and the UI says its address or the one thing between
 *     the reference and an address.
 *   - `step-runtime` — step captures have no value until the chain
 *     runs, so previews carry no value; the UI shows "Captured at
 *     runtime" or similar.
 *   - `dynamic` — a built-in generator; the value is freshly produced
 *     per resolution, so the preview carries the generator's
 *     description instead of a value.
 *   - `call-member` — a value of the call a mock answers; it exists
 *     only while a call is answered, so the preview names which value
 *     it is. With `takesName` the name is still to write: picking
 *     leaves the caret inside, after the dot, as a namespace row does.
 *
 * `definitionallyStale` rides the `value` / `stale` variants as an
 * orthogonal flag (a value can be expiry-stale, definitionally stale,
 * both, or neither): the UI badges "needs re-run" when it is set.
 * `entryDisabled` rides the same variants for env / collection /
 * workspace rows whose `enabled` flag is off — the row stays pickable
 * (the reference resolves unset until re-enabled) but the UI badges +
 * dims it.
 */
export type SuggestionPreview =
  | { kind: 'value'; value: string; masked: boolean; definitionallyStale?: boolean; entryDisabled?: boolean }
  | { kind: 'stale'; value: string; masked: boolean; definitionallyStale?: boolean; entryDisabled?: boolean }
  | { kind: 'reserved'; subtitle: string }
  | { kind: 'namespace'; subtitle: string }
  | { kind: 'live-state'; state: LiveReferenceState; activeEnvironmentName: string | null }
  | { kind: 'mock-state'; state: MockReferenceState<ReferencedMock> }
  | { kind: 'step-runtime' }
  | { kind: 'dynamic'; subtitle: string }
  | { kind: 'call-member'; member: CallMemberKind; takesName: boolean }
  /** Vault TOTP entry — UI shows "TOTP" badge + algorithm/digits/period
   *  hint. No `value` because the code is computed at request time. */
  | { kind: 'totp'; algorithm: string; digits: number; period: number; issuer?: string }
  /** Vault secret-manager entry — UI shows the provider + the reference
   *  in its native idiom. No `value`: the secret is fetched from the
   *  provider at consume time and never held for display. */
  | { kind: 'secret-manager'; provider: SecretProviderId; reference: string };

/**
 * One candidate for the popover. `reference` is the exact text the UI
 * inserts between `{{` and `}}` (e.g. `env.API_HOST`).
 */
export interface VariableSuggestion {
  reference: string;
  scope: SuggestionScope;
  /** Tail of the reference — `API_HOST` for `env.API_HOST`, or
   *  `login.sessionId` for `step.login.sessionId`. */
  name: string;
  preview: SuggestionPreview;
  /** Within a scope: higher is preferred. Stale / disabled entries
   *  drop below their fresh peers. */
  priority: number;
  /** When true, reserved-namespace / disabled-by-context entries. UI
   *  renders them dimmed + non-pickable (or pickable-but-flagged,
   *  depending on behavior). */
  disabled?: boolean;
  /** Sticky on the INITIAL (empty-query) list only — the `dynamic.`
   *  scaffold (and `call.` in a mock's answer) leads the list so the
   *  namespace is always discoverable; once the user types it competes
   *  by match rank like any scaffold. */
  pinned?: boolean;
  /** Optional backing-workflow uid for live suggestions — lets the UI
   *  jump to the workflow editor from the row. */
  workflowUid?: string;
  /** Tied to `workflowStep.steps[n].id` for step suggestions. Empty
   *  otherwise. */
  stepId?: string;
}

// ── Scope priority (resolver walk order, locked decision #10) ─────

const SCOPE_PRIORITY: Record<SuggestionScope, number> = {
  vault: 0,
  env: 1,
  collection: 2,
  workspace: 3,
  live: 4,
  step: 5,
  mock: 6,
  file: 7,
  call: 8,
  dynamic: 9,
};

/** Priority baseline each entry gets before adjustments (stale, disabled). */
const BASE_PRIORITY = 100;
/** Live entries whose cache row is past its expiry drop this far below
 *  their fresh peers so they sort after equally-matching fresh entries. */
const STALE_PENALTY = 50;
/** Env / collection / workspace rows whose `enabled` flag is off drop
 *  below their enabled peers — still offered (marked), rarely wanted. */
const DISABLED_ROW_PENALTY = 50;
/** Reserved-namespace entries (file) sink below every real
 *  suggestion regardless of match rank. */
const DISABLED_PENALTY = 200;

// ── Helpers ───────────────────────────────────────────────────────

function scopeAllowed(scope: SuggestionScope, context: SuggestionContext): boolean {
  if (context.allowed?.[scope] === false) return false;
  // Implicit gates — can't offer collection.* without knowing which collection,
  // step.* is meaningless outside an active workflow step editor, and call.*
  // outside a mock's answer. `allowed` can't force these on; the data just
  // isn't there.
  if (scope === 'collection' && !context.collectionId) return false;
  if (scope === 'step' && !context.workflowStep) return false;
  if (scope === CALL_NAMESPACE && !context.mockAnswer) return false;
  return true;
}

function maskForScope(scope: SuggestionScope, entry: VariableEntry | null, maskAll: boolean): boolean {
  if (maskAll) return true;
  switch (scope) {
    case 'vault':
      return true;
    case 'live':
    case 'step':
      return true;
    case 'env':
    case 'collection':
    case 'workspace':
      return entry?.type === 'secret';
    default:
      return false;
  }
}

function valuePreview(value: string, masked: boolean, stale: boolean, definitionallyStale = false): SuggestionPreview {
  const kind = stale ? 'stale' : 'value';
  return definitionallyStale ? { kind, value, masked, definitionallyStale: true } : { kind, value, masked };
}

/** Preview for a user-scoped row (env / collection / workspace) —
 *  disabled rows carry the `entryDisabled` marker. */
function entryPreview(entry: VariableEntry, masked: boolean): SuggestionPreview {
  return entry.enabled === false
    ? { kind: 'value', value: entry.value, masked, entryDisabled: true }
    : valuePreview(entry.value, masked, false);
}

function entryPenalty(entry: VariableEntry): number {
  return entry.enabled === false ? DISABLED_ROW_PENALTY : 0;
}

function buildEnvSuggestion(
  name: string,
  entry: VariableEntry,
  sourceOrder: number,
  fromActive: boolean,
  maskAll: boolean,
): VariableSuggestion {
  return {
    reference: `env.${name}`,
    scope: 'env',
    name,
    preview: entryPreview(entry, maskForScope('env', entry, maskAll)),
    // Fallback-env entries sort below active-env entries by decrementing
    // priority an extra step. Within a bucket, insertion order controls.
    priority: BASE_PRIORITY - sourceOrder - (fromActive ? 0 : 1) - entryPenalty(entry),
  };
}

// ── buildSuggestions ───────────────────────────────────────────────

/**
 * Build every candidate suggestion the input site could offer, in
 * stable scope-priority order. Caller re-filters by query via
 * {@link filterSuggestions}; both functions are pure, so callers can
 * memoize `buildSuggestions` by registry-signature and only re-run the
 * filter on keystrokes.
 */
export function buildSuggestions(registries: SuggestionRegistries, context: SuggestionContext): VariableSuggestion[] {
  const out: VariableSuggestion[] = [];
  const maskAll = context.maskAll === true;

  // 1. vault
  if (scopeAllowed('vault', context)) {
    let order = 0;
    for (const secret of registries.vault) {
      // Client-certificate entries are not template-resolvable — never
      // suggest a `{{vault.X}}` reference that could only fail.
      if (secret.kind === 'client-certificate') continue;
      const preview: SuggestionPreview =
        secret.kind === 'totp'
          ? {
              kind: 'totp',
              algorithm: secret.algorithm,
              digits: secret.digits,
              period: secret.period,
              ...(secret.issuer ? { issuer: secret.issuer } : {}),
            }
          : secret.kind === 'secret-manager'
            ? {
                kind: 'secret-manager',
                provider: secret.locator.provider,
                reference: formatSecretLocator(secret.locator),
              }
            : valuePreview(secret.value, maskForScope('vault', null, maskAll), false);
      out.push({
        reference: `vault.${secret.name}`,
        scope: 'vault',
        name: secret.name,
        preview,
        priority: BASE_PRIORITY - order,
      });
      order++;
    }
  }

  // 2. env — merge active + default, active wins on name collision.
  // Exception mirroring the resolver: a DISABLED active-env row falls
  // through to the default env, so an enabled fallback row with the
  // same name replaces the disabled pick (one row per reference).
  if (scopeAllowed('env', context)) {
    const active = registries.environments.find((e) => e.uid === registries.activeEnvironmentId) ?? null;
    const fallback =
      registries.defaultEnvironmentId && registries.defaultEnvironmentId !== registries.activeEnvironmentId
        ? (registries.environments.find((e) => e.uid === registries.defaultEnvironmentId) ?? null)
        : null;
    const picked = new Map<string, { entry: VariableEntry; fromActive: boolean }>();
    if (active) {
      for (const v of active.variables) {
        if (v.value === '') continue;
        if (picked.has(v.name)) continue;
        picked.set(v.name, { entry: v, fromActive: true });
      }
    }
    if (fallback) {
      for (const v of fallback.variables) {
        if (v.value === '') continue;
        const current = picked.get(v.name);
        if (!current) {
          picked.set(v.name, { entry: v, fromActive: false });
        } else if (current.entry.enabled === false && v.enabled !== false) {
          picked.set(v.name, { entry: v, fromActive: false });
        }
      }
    }
    let order = 0;
    for (const [name, pick] of picked) {
      out.push(buildEnvSuggestion(name, pick.entry, order, pick.fromActive, maskAll));
      order++;
    }
  }

  // 3. collection — only when mounted under a collection.
  if (scopeAllowed('collection', context) && context.collectionId) {
    const coll = registries.collections.find((c) => c.uid === context.collectionId);
    if (coll) {
      let order = 0;
      for (const v of coll.variables) {
        if (v.value === '') continue;
        out.push({
          reference: `collection.${v.name}`,
          scope: 'collection',
          name: v.name,
          preview: entryPreview(v, maskForScope('collection', v, maskAll)),
          priority: BASE_PRIORITY - order - entryPenalty(v),
        });
        order++;
      }
    }
  }

  // 4. workspace
  if (scopeAllowed('workspace', context)) {
    let order = 0;
    for (const v of registries.workspaceVariables) {
      if (v.value === '') continue;
      out.push({
        reference: `workspace.${v.name}`,
        scope: 'workspace',
        name: v.name,
        preview: entryPreview(v, maskForScope('workspace', v, maskAll)),
        priority: BASE_PRIORITY - order - entryPenalty(v),
      });
      order++;
    }
  }

  // 5. live
  if (scopeAllowed('live', context)) {
    const activeEnvironmentName =
      registries.environments.find((environment) => environment.uid === registries.activeEnvironmentId)?.name ?? null;
    let order = 0;
    for (const [name, state] of registries.liveStates) {
      if (state.kind === 'no-variable') continue;
      const held = state.kind === 'value';
      out.push({
        reference: `live.${name}`,
        scope: 'live',
        name,
        preview: held
          ? valuePreview(state.value, maskForScope('live', null, maskAll), state.expired, state.needsRerun)
          : { kind: 'live-state', state, activeEnvironmentName },
        priority: BASE_PRIORITY - order - (held && !state.expired ? 0 : STALE_PENALTY),
        workflowUid: state.variable.workflowUid,
      });
      order++;
    }
  }

  // 6. step — only within an active workflow step context; only prior steps.
  if (scopeAllowed('step', context) && context.workflowStep) {
    const { steps, currentStepIndex } = context.workflowStep;
    const cutoff = Math.min(currentStepIndex, steps.length);
    let order = 0;
    for (let i = 0; i < cutoff; i++) {
      const step = steps[i];
      if (!step) continue;
      for (const capture of step.captures) {
        out.push({
          reference: `step.${step.id}.${capture.name}`,
          scope: 'step',
          name: `${step.id}.${capture.name}`,
          preview: { kind: 'step-runtime' },
          priority: BASE_PRIORITY - order,
          stepId: step.id,
        });
        order++;
      }
    }
  }

  // 7. mock — only where a request is written. A row a mock, by the key
  // it holds; one that runs and is reached leads. No scaffold: nothing
  // is created from a reference, a mock is made in the sidebar.
  if (registries.mockStates !== null && scopeAllowed(MOCK_NAMESPACE, context)) {
    let order = 0;
    for (const state of registries.mockStates.values()) {
      if (state.kind === 'no-mock') continue;
      out.push({
        reference: `${MOCK_NAMESPACE}.${state.mock.key}`,
        scope: MOCK_NAMESPACE,
        name: state.mock.key,
        preview: { kind: 'mock-state', state },
        priority: BASE_PRIORITY - order - (state.kind === 'running' ? 0 : STALE_PENALTY),
      });
      order++;
    }
  }

  // Namespace scaffolds — every user-creatable scope the site allows
  // surfaces UNCONDITIONALLY (even when the scope already contributed
  // concrete entries above), so the bottom of the list is a stable
  // "add a variable in scope X" block: the display tiers sort scaffolds
  // below every concrete value and above the reserved rows. Picking one
  // scaffolds `{{scope.}}` (see the input's insert handler). The set
  // mirrors the "Add to" create scopes.
  const SCAFFOLD_SCOPES: Array<{ ns: ScopeNamespace; subtitle: string }> = [
    { ns: 'vault', subtitle: 'Add a secret' },
    { ns: 'env', subtitle: 'Add an environment variable' },
    { ns: 'collection', subtitle: 'Add a collection variable' },
    { ns: 'workspace', subtitle: 'Add a workspace variable' },
  ];
  for (const { ns, subtitle } of SCAFFOLD_SCOPES) {
    if (!scopeAllowed(ns, context)) continue;
    out.push({
      reference: `${ns}.`,
      scope: ns,
      name: '',
      preview: { kind: 'namespace', subtitle },
      priority: BASE_PRIORITY - DISABLED_PENALTY + 1,
    });
  }

  // 8. file — reserved/disabled in v1.
  // `file` lives in SCOPE_NAMESPACES in the resolver, but the plan
  // treats it as reserved until a full file-blob registry ships (v2).
  if (scopeAllowed('file', context)) {
    out.push({
      reference: 'file.',
      scope: 'file',
      name: '',
      preview: { kind: 'reserved', subtitle: 'File references coming soon' },
      priority: BASE_PRIORITY - DISABLED_PENALTY,
      disabled: true,
    });
  }

  // 9. dynamic — one pinned `dynamic.` scaffold plus one concrete row
  // per built-in generator. The scaffold is the always-visible entry
  // point (sticky first row); the generator rows stay hidden until the
  // query commits to the scope (see `filterSuggestions`), so the
  // top-level list isn't flooded with nine rows. Values regenerate per
  // resolution, so previews carry the description instead of a value.
  if (scopeAllowed('dynamic', context)) {
    out.push({
      reference: 'dynamic.',
      scope: 'dynamic',
      name: '',
      preview: { kind: 'namespace', subtitle: 'Built-in generators — uuid, timestamp, …' },
      priority: BASE_PRIORITY,
      pinned: true,
    });
    let order = 0;
    for (const g of DYNAMIC_GENERATORS) {
      out.push({
        reference: `dynamic.${g.name}`,
        scope: 'dynamic',
        name: g.name,
        preview: { kind: 'dynamic', subtitle: g.description },
        priority: BASE_PRIORITY - order,
      });
      order++;
    }
  }

  // 10. call — only in a mock's answer. One pinned `call.` scaffold and
  // a row a member, in the order a picker lists them; like the
  // generators, the member rows stay hidden until the query commits to
  // the scope. A member that takes a name is written to its dot.
  if (scopeAllowed(CALL_NAMESPACE, context)) {
    out.push({
      reference: `${CALL_NAMESPACE}.`,
      scope: CALL_NAMESPACE,
      name: '',
      preview: { kind: 'namespace', subtitle: 'Values of the call — method, path, headers, …' },
      priority: BASE_PRIORITY,
      pinned: true,
    });
    let order = 0;
    for (const form of CALL_MEMBER_FORMS) {
      const name = form.takesName ? `${form.text}.` : form.text;
      out.push({
        reference: `${CALL_NAMESPACE}.${name}`,
        scope: CALL_NAMESPACE,
        name,
        preview: { kind: 'call-member', member: form.kind, takesName: form.takesName },
        priority: BASE_PRIORITY - order,
      });
      order++;
    }
  }

  return out;
}

/**
 * Whether a pick is a name still to finish — a namespace scaffold, a
 * member of the call that takes a name. The host lands the caret
 * inside the braces, after the dot, and its list reopens narrowed.
 */
export function leavesCaretInside(suggestion: VariableSuggestion): boolean {
  const { preview } = suggestion;
  return preview.kind === 'namespace' || (preview.kind === 'call-member' && preview.takesName);
}

/**
 * The row that completes a call reference as it is typed
 * (`call.headers.X-Plan`), or null where the query is no member of the
 * call written with a name. A name is free text, so no registry lists
 * it: without this row the list would read "no matches" over a
 * reference that is valid. Offered by the host where the field stands
 * in a mock's answer.
 */
export function typedCallMemberSuggestion(query: string): VariableSuggestion | null {
  const parsed = parseReference(query);
  if (!parsed.ok || parsed.ref.namespace !== CALL_NAMESPACE) return null;
  const member = parseCallMember(parsed.ref.name);
  if (member === null || !callMemberTakesName(member.kind)) return null;
  return {
    reference: parsed.ref.raw,
    scope: CALL_NAMESPACE,
    name: parsed.ref.name,
    preview: { kind: 'call-member', member: member.kind, takesName: false },
    priority: BASE_PRIORITY,
  };
}

// ── filterSuggestions ──────────────────────────────────────────────

/**
 * Three match ranks, per locked decision #10:
 *   0 — exact (case-sensitive) prefix of the reference.
 *   1 — case-insensitive prefix.
 *   2 — case-insensitive substring anywhere in the reference.
 * Lower rank wins. Non-matches are dropped.
 */
type MatchRank = 0 | 1 | 2;

/** Display tier for the sort: concrete values first, empty-scope
 *  discovery rows next, reserved "coming soon" rows last. */
function displayTier(s: VariableSuggestion): 0 | 1 | 2 {
  if (s.preview.kind === 'reserved') return 2;
  if (s.preview.kind === 'namespace') return 1;
  return 0;
}

function matchRank(reference: string, name: string, query: string): MatchRank | null {
  if (query === '') return 0;
  // Prefix matches are checked against BOTH the full reference
  // (`env.API_URL`) and the name tail (`API_URL`). A user typing `api`
  // into an empty picker is almost always searching by name, not by
  // scope; but typing `env.` or `vault.TOK` should narrow by scope via
  // the reference. Covering both keeps the common cases fluid.
  if (reference.startsWith(query) || name.startsWith(query)) return 0;
  const qLower = query.toLowerCase();
  if (reference.toLowerCase().startsWith(qLower) || name.toLowerCase().startsWith(qLower)) return 1;
  if (reference.toLowerCase().includes(qLower)) return 2;
  return null;
}

/**
 * Apply the user's partial input (everything between the trailing
 * `{{` and the caret) to the candidate list, returning matches in
 * display order:
 *
 *   0. On an EMPTY query only: pinned rows (the `dynamic.` scaffold)
 *      above everything — the initial list keeps the entry point
 *      sticky; typing makes it compete by rank like any scaffold.
 *   1. Lower {@link MatchRank} first (exact prefix > ci prefix > ci
 *      substring).
 *   2. Scope priority ascending (vault above env above collection, …).
 *   3. Higher suggestion priority within scope first (fresh live
 *      above stale, ordinal index, etc.).
 *   4. Alphabetical by reference as a stable tiebreaker.
 *
 * Empty query returns everything (caller is expected to inject recent
 * references at the top before / after calling this).
 */
export function filterSuggestions(all: ReadonlyArray<VariableSuggestion>, query: string): VariableSuggestion[] {
  const trimmed = query;
  const ranked: Array<{ rank: MatchRank; s: VariableSuggestion }> = [];
  for (const s of all) {
    // Namespace scaffolds drop out once the query commits to a scope
    // (contains a `.`): by then the user is naming a variable inside
    // that scope, not browsing scopes. A member of the call that takes
    // a name is no scaffold: it stays up to its own dot, and stops
    // matching once the name is being written.
    if (s.preview.kind === 'namespace' && trimmed.includes('.')) continue;
    // Generator rows and the call's members stay hidden while the
    // query is empty — the pinned `dynamic.` and `call.` scaffolds are
    // the browse entry points; committing to one (or typing a match)
    // reveals its catalog.
    if ((s.preview.kind === 'dynamic' || s.preview.kind === 'call-member') && trimmed === '') continue;
    // Never surface reserved rows just because their prefix matches —
    // they only appear when the query is empty or matches something
    // before the dot. We still accept matches on the `file.` prefix so
    // the user can DISCOVER the reserved state.
    const rank = matchRank(s.reference, s.name, trimmed);
    if (rank === null) continue;
    ranked.push({ rank, s });
  }

  // Pinned rows (the `dynamic.` scaffold) lead the INITIAL list only —
  // once the user types, they compete by match rank like any scaffold.
  const pinActive = trimmed === '';

  ranked.sort((a, b) => {
    if (pinActive) {
      const pinA = a.s.pinned === true ? 0 : 1;
      const pinB = b.s.pinned === true ? 0 : 1;
      if (pinA !== pinB) return pinA - pinB;
    }
    if (a.rank !== b.rank) return a.rank - b.rank;
    // Concrete values rank above empty-scope discovery rows, which rank
    // above reserved "coming soon" rows — a real value is always the
    // likelier pick than a scope category.
    const ta = displayTier(a.s);
    const tb = displayTier(b.s);
    if (ta !== tb) return ta - tb;
    const pa = SCOPE_PRIORITY[a.s.scope];
    const pb = SCOPE_PRIORITY[b.s.scope];
    if (pa !== pb) return pa - pb;
    if (a.s.priority !== b.s.priority) return b.s.priority - a.s.priority;
    return a.s.reference.localeCompare(b.s.reference);
  });

  return ranked.map((r) => r.s);
}

// ── Public re-exports for tests and callers ──────────────────────

export { SCOPE_PRIORITY };
