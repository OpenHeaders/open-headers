/**
 * Type surface for the settings architecture.
 *
 * `SettingsMap` is the central type-union of every registered setting
 * key → its value type. Each schema file augments this interface via
 * TypeScript declaration merging:
 *
 *     declare module '@openheaders/ui/workbench/settings/types' {
 *       interface SettingsMap {
 *         'appearance.theme': 'light' | 'dark' | 'auto';
 *       }
 *     }
 *
 * After augmentation, `useSetting('appearance.theme')` is fully typed
 * and `useSetting('typo')` is a compile error. `SettingKey` is the
 * union of all registered keys.
 *
 * `SettingDef` is the runtime metadata for one setting. `CategoryDef`
 * is metadata for one category in the left nav.
 */

import type { Capabilities } from '@openheaders/core/capabilities';
import type { MessageKey } from '@openheaders/i18n';
import type { Translate } from '@openheaders/ui/context/LocaleContext';
import type { DesktopFeature } from '@openheaders/ui/shared/desktop-teaser';
import type { ComponentType, ReactNode } from 'react';
import type * as v from 'valibot';
import type { SettingScope } from './storage/adapter';

// ── The type-level registry ───────────────────────────────────────────
//
// Each schema file extends this interface with its own keys. The empty
// marker property exists to keep the interface non-empty under `exactly`
// tooling and give IDEs something to hover when no schemas are loaded.

// biome-ignore lint/suspicious/noEmptyInterface: populated via declaration merging in schema files
export interface SettingsMap {}

export type SettingKey = keyof SettingsMap & string;

// ── Field type variants ──────────────────────────────────────────────

export type SettingType =
  | 'boolean'
  | 'number'
  | 'string'
  | 'enum'
  | 'multi-select'
  | 'keybinding'
  | 'code'
  | 'keyvalue'
  | 'color'
  | 'action'
  | 'info'
  | 'files-browser';

// ── Localizable registry text ────────────────────────────────────────
//
// Every user-facing text field on a registry entry is either a raw
// English string (unconverted schema files) or a `MessageKey` into the
// `workbench.settings.*` catalog namespace — exactly one of the pair.
// Rendering goes through the resolvers in `localize.ts`; nothing reads
// `label`/`description` directly once a surface is extracted.

export type LabeledText = { label: string; labelKey?: never } | { label?: never; labelKey: MessageKey };

export type DescribedText =
  | { description: string; descriptionKey?: never }
  | { description?: never; descriptionKey: MessageKey };

/** Optional description — both absent is allowed; the key wins when both exist. */
export interface OptionalDescribedText {
  description?: string;
  descriptionKey?: MessageKey;
}

// ── Per-type option shapes ───────────────────────────────────────────

export type EnumOption<T> = { value: T } & LabeledText & OptionalDescribedText;

/** The element type an enum/multi-select option picks for setting key `K`. */
export type EnumValue<K extends SettingKey> = SettingsMap[K] extends readonly (infer U)[] ? U : SettingsMap[K];

export interface NumberRange {
  min?: number;
  max?: number;
  step?: number;
  /** 'input' renders an InputNumber, 'slider' renders a Slider. Default 'input'. */
  control?: 'input' | 'slider';
}

/**
 * One entry of a font-family preset table (`APPEARANCE_FONT_PRESETS` /
 * `EDITOR_FONT_PRESETS`). Font names stay literal labels (proper
 * nouns); the description rides the raw-or-key pair like every other
 * registry text.
 */
export type FontPreset = {
  id: string;
  label: string;
  stack: string;
} & OptionalDescribedText;

/** What an act says once it has run: the page's passing message. An act that says nothing is silent. */
export interface ActionOutcome {
  kind: 'success' | 'warning' | 'error';
  text: string;
}

export type SayOutcome = (outcome: ActionOutcome) => void;

/**
 * One button of an action row. A row that holds several lists each in
 * its `(i)` by the button's own name, with the act's description.
 */
export type ActionSpec = LabeledText &
  OptionalDescribedText & {
    /**
     * The button handler. Receives the active-locale translator, so
     * what it says localizes, and `say`, which hands the row its outcome
     * — `resolveSettingDef` binds the translator, so the resolved
     * action's `run` takes `say` alone.
     */
    run: (t: Translate, say: SayOutcome) => void | Promise<void>;
    /** Render the button in danger style (destructive). */
    danger?: boolean;
    /** The question asked before the act runs, in the app's small confirm over the button. */
    confirmKey?: MessageKey;
  };

// ── Setting definition ───────────────────────────────────────────────

/**
 * Runtime metadata for one setting, minus the localizable text pair —
 * `SettingDef` composes this with `LabeledText`/`DescribedText`, and
 * `ResolvedSettingDef` with plain resolved strings.
 *
 * Generic parameter `K` is the setting key (typed). `SettingsMap[K]` is
 * the value type, so every field on the def that traffics in values
 * (default, schema, enumOptions, etc.) is type-checked against it.
 */
export interface SettingDefBase<K extends SettingKey = SettingKey> {
  key: K;
  type: SettingType;
  default: SettingsMap[K];
  /**
   * Host-aware default. When set, this is the value used for `isModified`
   * comparison, reset, and unset reads — `default` becomes a fallback for
   * tests / non-runtime consumers that read the static definition. Use
   * when the same setting needs different defaults per host (e.g. a
   * picker whose schema-default option isn't valid on every host).
   */
  getDefault?: () => SettingsMap[K];
  /** valibot schema used to validate values at read and write time. */
  schema: v.BaseSchema<SettingsMap[K], SettingsMap[K], v.BaseIssue<unknown>>;

  /**
   * The Settings page the setting's row is on. A setting with none has no
   * row, no search hit and no command-palette line: its one control stands
   * elsewhere in the app, and the store keeps, exports and resets its value
   * as any other's.
   */
  category?: string;
  subcategory?: string;
  /** Extra keywords the search indexer considers alongside label/description/key. */
  tags?: readonly string[];

  scope: SettingScope;

  /**
   * Conditional visibility. Receives a type-safe getter for any other
   * setting value. Returning false hides the row from the shell but
   * keeps the value in storage (so toggling the gating setting back on
   * restores it unchanged).
   */
  when?: (get: <GK extends SettingKey>(k: GK) => SettingsMap[GK]) => boolean;

  /** Mark as experimental. The shell renders a flask icon beside the row. */
  experimental?: boolean;

  requiresConnection?: boolean;

  /**
   * Host-capability gate. When set, the row is editable only on hosts that
   * registered the named capability (see `@openheaders/core/capabilities`);
   * everywhere else the shell renders it visibly disabled with an
   * explanation and the value stays at its default. Unlike `when`, which
   * keys off other setting values, this keys off the running host — the
   * capability signal is injected at boot, so the chrome-free UI never
   * names a platform.
   */
  requiresCapability?: keyof Capabilities;

  /**
   * Copy shown on the disabled control when the host lacks
   * `requiresCapability`. Owned by the schema so the explanation reads in
   * the app's own terms; falls back to a generic message when omitted.
   * `capabilityUnavailableHintKey` is the localized form — the key wins
   * when both exist.
   */
  capabilityUnavailableHint?: string;
  capabilityUnavailableHintKey?: MessageKey;

  /**
   * Mark as deprecated. The `replacement` key, if provided, is auto-read
   * when the deprecated key is set, so renames are transparent.
   */
  deprecated?: {
    message: string;
    replacement?: SettingKey;
  };

  // ── Type-specific options ──────────────────────────────────────────

  /**
   * enum / multi-select only. For multi-select, the option value is
   * the element type of the array, not the array itself.
   */
  enumOptions?: readonly EnumOption<EnumValue<K>>[];
  /**
   * Host-aware options (`getDefault`'s sibling). When set, the field
   * layer renders these instead of `enumOptions`, resolved at render
   * time — after the entry point declared the host — so a picker whose
   * roster differs per host lists only the options this host has.
   * `enumOptions` stays the static fallback for tests / non-runtime
   * consumers.
   */
  getEnumOptions?: () => readonly EnumOption<EnumValue<K>>[];
  /** number only. */
  numberRange?: NumberRange;
  /** code only — syntax highlighting hint. */
  language?: 'json' | 'regex' | 'javascript' | 'plaintext';
  /** action only — the row's buttons, in the order they are drawn. */
  actions?: readonly ActionSpec[];
  /** info only — read-only display resolver. */
  infoValue?: () => ReactNode;

  /**
   * Opt-in override for the row editor. When present, SettingRow renders
   * this component instead of dispatching on `type`. Use sparingly: only
   * for settings whose write has cross-cutting side effects (peer
   * inspection, data migration, backups) that the generic field renderer
   * can't safely model — e.g. `backend.mode`, where a silent value swap
   * could strand or wipe data. The custom editor is responsible for the
   * full FieldRow chrome and any confirmation flow.
   */
  customEditor?: ComponentType<{ def: SettingDef }>;
}

/**
 * Runtime metadata for one setting. One of these is produced per entry
 * in a schema file and registered via `registerSetting`. The label and
 * description are each either raw English or a catalog `MessageKey`.
 */
export type SettingDef<K extends SettingKey = SettingKey> = SettingDefBase<K> & LabeledText & DescribedText;

/** A setting that is on a Settings page: what the shell, its search and the command palette list. */
export type PagedSettingDef<K extends SettingKey = SettingKey> = SettingDef<K> & { category: string };

// ── Resolved (render-ready) shapes ───────────────────────────────────
//
// Produced by `resolveSettingDef` in `localize.ts`. The field layer
// (SettingRow's children) only ever sees these — every localizable
// text field is a definite string in the active locale.

export interface ResolvedEnumOption<T> {
  value: T;
  label: string;
  description?: string;
}

export interface ResolvedActionSpec {
  label: string;
  description?: string;
  run: (say: SayOutcome) => void | Promise<void>;
  danger?: boolean;
  confirm?: string;
}

export type ResolvedSettingDef<K extends SettingKey = SettingKey> = Omit<
  SettingDefBase<K>,
  'enumOptions' | 'getEnumOptions' | 'actions'
> & {
  label: string;
  description: string;
  enumOptions?: readonly ResolvedEnumOption<EnumValue<K>>[];
  actions?: readonly ResolvedActionSpec[];
};

// ── Category definition ──────────────────────────────────────────────

export type SubcategoryDef = {
  id: string;
  /** Lower = earlier in the nav. */
  order: number;
} & LabeledText;

export interface CategoryPaneProps {
  category: CategoryDef;
  defs: readonly SettingDef[];
  /** Navigate the shell to another category (landing panes link to their children). */
  onSelectCategory?: (categoryId: string) => void;
}

/**
 * Render-time signals available to category `when` predicates beyond
 * what module scope can answer synchronously (host kind is read via
 * `getCurrentHost()`; admin-ness arrives async from the daemon probe).
 */
export interface CategoryVisibilityContext {
  /**
   * Whether the calling subject may administer the reachable daemon —
   * the client-side read of the server's `daemon.admin` resolution
   * (`useServerAdminStatus`). `unknown` while the probe is in flight.
   */
  daemonAdmin: 'unknown' | 'admin' | 'denied';
}

export type CategoryDef = LabeledText &
  OptionalDescribedText & {
    id: string;
    icon: ReactNode;
    /** Lower = earlier in the left nav. */
    order: number;
    /**
     * Id of the parent category. Children render indented under the
     * parent's expand caret in the nav tree; everywhere else (search,
     * panes, deep links) they behave as ordinary categories.
     */
    parent?: string;
    subcategories?: readonly SubcategoryDef[];
    /**
     * Conditional visibility for the whole category. Returning false
     * removes it from the nav and the pane rotation on this host —
     * setting-level `when` still governs individual rows reached through
     * search. Evaluated at render time, so boot-injected host signals
     * (e.g. `getCurrentHost()`) are safe to read here; async signals
     * (admin-ness) arrive through the context and re-evaluate on change.
     */
    when?: (ctx: CategoryVisibilityContext) => boolean;
    /**
     * Keep the category in the nav when `when` returns false and render
     * a desktop teaser (explainer + download CTA) for the named feature
     * instead of the pane — the settings twin of the dock registry's
     * `teaserWhenUnavailable`. Omitted → `when` hides as before. Only
     * meaningful together with `when`.
     */
    teaserWhenUnavailable?: DesktopFeature;
    /**
     * Optional custom renderer for the right-hand pane. When omitted the
     * default `CategoryPane` (rows-in-cards) is used. Categories with
     * UX requirements beyond a flat field list register their own —
     * e.g. the Backend category uses {@link BackendPane} so users pick
     * a hosting scenario before the relevant config surfaces.
     */
    renderPane?: ComponentType<CategoryPaneProps>;
  };
