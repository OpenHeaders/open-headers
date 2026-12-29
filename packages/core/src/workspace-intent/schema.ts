/**
 * Valibot schema for `WorkspaceIntent` — the navigation contract.
 *
 * Every kind is a schema-validated literal-tagged object. The `kind`
 * picklist is exported so the router's reducer can exhaust via a
 * `assertNever` guard, making "adding a new intent without handling it"
 * a compile error.
 *
 * All uid-bearing kinds use the shared 8-char `UidSchema` to match the
 * rest of the persisted data model (invariant #2 in the data-model plan).
 */

import * as v from 'valibot';
import { UidSchema } from '../schemas/common';

// ── Shared sub-schemas ──────────────────────────────────────────────

/** The 11 extension rule types — matches `ExtensionRuleType`. */
export const IntentRuleTypeSchema = v.picklist([
  'header',
  'block',
  'redirect',
  'query-param',
  'inject',
  'delay',
  'request-body',
  'response',
  'ws',
  'sse',
  'auth',
]);

/**
 * Docs-section id — lowercase-with-hyphens, matches how InspectorDocs
 * declares its SectionTitle ids (e.g. `doc-system-status`,
 * `keyboard-shortcuts`, `actions-mock`). Enforced at the schema layer
 * so a malformed section id can't bypass sanitation on the renderer.
 */
export const DocsSectionIdSchema = v.pipe(v.string(), v.minLength(1), v.maxLength(64), v.regex(/^[a-z0-9][a-z0-9-]*$/));

/**
 * The tool windows a surface outside the workbench opens by id — the
 * workbench's own ids for them. The windows with a kind of their own
 * (`open-notifications`, `open-docs`) are not listed.
 */
export const IntentToolWindowIdSchema = v.picklist(['http-rules', 'api-requests', 'workflows']);

export type IntentToolWindowId = v.InferOutput<typeof IntentToolWindowIdSchema>;

/** Non-empty string with a sane upper bound — for hosted URLs and similar. */
const BoundedStringSchema = v.pipe(v.string(), v.minLength(1), v.maxLength(2048));

// ── Per-kind intent shapes ──────────────────────────────────────────

export const OpenWorkspaceIntentSchema = v.object({
  kind: v.literal('open-workspace'),
});

export const OpenDocsIntentSchema = v.object({
  kind: v.literal('open-docs'),
  section: DocsSectionIdSchema,
});

/** Open (or focus) the workbench and activate the Notifications tool window. */
export const OpenNotificationsIntentSchema = v.object({
  kind: v.literal('open-notifications'),
});

/**
 * Open (or focus) the workbench and front one of its tool windows — a
 * hidden one is restored first. Nothing is opened in the editor.
 */
export const OpenToolWindowIntentSchema = v.object({
  kind: v.literal('open-tool-window'),
  window: IntentToolWindowIdSchema,
});

/** Open (or focus) the workbench and show the What's New window. */
export const OpenWhatsNewIntentSchema = v.object({
  kind: v.literal('open-whats-new'),
});

/** Open (or focus) the workbench and show the report-a-problem dialog. */
export const OpenReportIssueIntentSchema = v.object({
  kind: v.literal('open-report-issue'),
});

export const EditRuleIntentSchema = v.object({
  kind: v.literal('edit-rule'),
  uid: UidSchema,
});

export const CreateRuleIntentSchema = v.object({
  kind: v.literal('create-rule'),
  ruleType: IntentRuleTypeSchema,
  templateKey: v.optional(v.pipe(v.string(), v.minLength(1), v.maxLength(128))),
  draftNonce: v.optional(v.pipe(v.string(), v.minLength(1), v.maxLength(128))),
  context: v.optional(
    v.object({
      collectionId: UidSchema,
      folderPath: v.optional(BoundedStringSchema),
    }),
  ),
});

export const EditEnvironmentIntentSchema = v.object({
  kind: v.literal('edit-environment'),
  uid: UidSchema,
});

/**
 * `create-environment` — request that the workbench mint a new
 * environment, then open its editor tab. Carries no payload: the
 * workbench picks the next available "New Environment (N)" name on
 * receipt, so a stale link can't collide with a name the user has
 * since reused. Same pattern as `create-live-variable`.
 *
 * Dispatched primarily from surfaces that don't host the environments
 * list themselves (devpanel toolbar, popup), which previously had to
 * route via `open-workspace-vars` as a fallback — that opened the
 * Workspace Variables tab instead of creating an env, surfacing as a
 * mis-routing bug. With this kind, those surfaces wire `+ New env`
 * directly to a structurally correct destination.
 */
export const CreateEnvironmentIntentSchema = v.object({
  kind: v.literal('create-environment'),
});

export const OpenCollectionVarsIntentSchema = v.object({
  kind: v.literal('open-collection-vars'),
  uid: UidSchema,
});

export const OpenRequestCollectionVarsIntentSchema = v.object({
  kind: v.literal('open-request-collection-vars'),
  uid: UidSchema,
});

export const OpenTemplateCollectionVarsIntentSchema = v.object({
  kind: v.literal('open-template-collection-vars'),
  uid: UidSchema,
});

export const OpenRequestEditorIntentSchema = v.object({
  kind: v.literal('open-request-editor'),
  uid: UidSchema,
});

/**
 * `open-mock` — show a mock's tab, at one of its routes where one is
 * named. Dispatched by the devpanel after it made a response it
 * observed a route of the mock: Start is on the mock's tab, not there.
 */
export const OpenMockIntentSchema = v.object({
  kind: v.literal('open-mock'),
  uid: UidSchema,
  routeUid: v.optional(UidSchema),
});

export const OpenSettingsIntentSchema = v.object({
  kind: v.literal('open-settings'),
  target: v.optional(
    v.union([
      v.object({ settingKey: v.pipe(v.string(), v.minLength(1), v.maxLength(128)) }),
      v.object({ categoryId: v.pipe(v.string(), v.minLength(1), v.maxLength(128)) }),
    ]),
  ),
});

export const OpenWorkspaceManagerIntentSchema = v.object({
  kind: v.literal('open-workspace-manager'),
});

/**
 * Open the export modal for the recipient's *active* workspace, scoped
 * to the whole workspace. Dispatched from popup / sidepanel surfaces
 * where the export dialog cannot live (those views are too narrow for
 * the modal). The navigator focuses or creates the workspace tab; the
 * router then drives the modal open with `scope = 'workspace'`.
 */
export const OpenExportModalIntentSchema = v.object({
  kind: v.literal('open-export-modal'),
});

/**
 * Open the workspace's "Import from file…" modal (drop zone + Browse).
 * Same hand-off pattern as `open-export-modal`: popup / sidepanel
 * dispatches, navigator routes the user into the workspace tab, the
 * router triggers the modal.
 */
export const OpenImportModalIntentSchema = v.object({
  kind: v.literal('open-import-modal'),
});

/**
 * Open the workspace's "Migrate from another tool" modal (the account
 * pull on the extension, the migration ladder on the desktop). Same
 * hand-off pattern as `open-import-modal`: popup / sidepanel
 * dispatches, navigator routes the user into the workspace tab, the
 * router triggers the modal. Hosts without a migration entry (web)
 * treat it as a no-op.
 */
export const OpenMigrateModalIntentSchema = v.object({
  kind: v.literal('open-migrate-modal'),
});

export const OpenWorkspaceVarsIntentSchema = v.object({
  kind: v.literal('open-workspace-vars'),
});

export const OpenVaultIntentSchema = v.object({
  kind: v.literal('open-vault'),
});

// ── Live Variables (Phase F) ───────────────────────────────────────

/**
 * Open the Live Variables list page. The list-level twin of
 * `open-workspace-vars` / `open-vault` — dispatched by system surfaces
 * (devpanel env selector footer) that have no LV surface of their own.
 */
export const OpenLiveVariablesIntentSchema = v.object({
  kind: v.literal('open-live-variables'),
});

export const EditLiveVariableIntentSchema = v.object({
  kind: v.literal('edit-live-variable'),
  uid: UidSchema,
});

export const EditLiveWorkflowIntentSchema = v.object({
  kind: v.literal('edit-live-workflow'),
  uid: UidSchema,
});

export const CreateLiveVariableIntentSchema = v.object({
  kind: v.literal('create-live-variable'),
  /**
   * Optional pre-fill carrying a seed request for the workflow's first
   * step. Populated by the Response panel's "Capture response to live
   * variable" action so the LV editor opens with the current request
   * already bound, letting the user pick an extractor against the
   * displayed response without re-running it.
   */
  seedRequestUid: v.optional(UidSchema),
});

/**
 * `create-live-workflow` — open a new workflow's draft tab. Carries no
 * payload: the workbench names the draft on receipt, as it does for a
 * draft made inside it.
 */
export const CreateLiveWorkflowIntentSchema = v.object({
  kind: v.literal('create-live-workflow'),
});

/**
 * `create-api-request` — open a scratch API-request tab in the
 * workbench, optionally pre-filled from a stashed `RequestSeed`
 * (devpanel "Create API request" CTA). Same nonce handoff as
 * `create-rule`: the payload can carry a full captured body, so it
 * travels through the background draft store rather than the URL.
 * Absent/expired nonce degrades to a blank scratch request tab.
 */
export const CreateApiRequestIntentSchema = v.object({
  kind: v.literal('create-api-request'),
  draftNonce: v.optional(v.pipe(v.string(), v.minLength(1), v.maxLength(128))),
});

// ── Union + kind picklist ───────────────────────────────────────────

export const WorkspaceIntentSchema = v.variant('kind', [
  OpenWorkspaceIntentSchema,
  OpenDocsIntentSchema,
  OpenNotificationsIntentSchema,
  OpenToolWindowIntentSchema,
  OpenWhatsNewIntentSchema,
  OpenReportIssueIntentSchema,
  EditRuleIntentSchema,
  CreateRuleIntentSchema,
  EditEnvironmentIntentSchema,
  CreateEnvironmentIntentSchema,
  OpenCollectionVarsIntentSchema,
  OpenRequestCollectionVarsIntentSchema,
  OpenTemplateCollectionVarsIntentSchema,
  OpenRequestEditorIntentSchema,
  OpenMockIntentSchema,
  OpenSettingsIntentSchema,
  OpenWorkspaceManagerIntentSchema,
  OpenWorkspaceVarsIntentSchema,
  OpenVaultIntentSchema,
  OpenLiveVariablesIntentSchema,
  EditLiveVariableIntentSchema,
  EditLiveWorkflowIntentSchema,
  CreateLiveVariableIntentSchema,
  CreateLiveWorkflowIntentSchema,
  OpenExportModalIntentSchema,
  OpenImportModalIntentSchema,
  OpenMigrateModalIntentSchema,
  CreateApiRequestIntentSchema,
]);

export type WorkspaceIntent = v.InferOutput<typeof WorkspaceIntentSchema>;

/**
 * All valid intent kinds. Exported so the renderer reducer can exhaust
 * via `assertNever` — adding a new kind without handling it becomes a
 * compile error. Keep in sync with the variant members above.
 */
export const WORKSPACE_INTENT_KINDS = [
  'open-workspace',
  'open-docs',
  'open-notifications',
  'open-tool-window',
  'open-whats-new',
  'open-report-issue',
  'edit-rule',
  'create-rule',
  'edit-environment',
  'create-environment',
  'open-collection-vars',
  'open-request-collection-vars',
  'open-template-collection-vars',
  'open-request-editor',
  'open-mock',
  'open-settings',
  'open-workspace-manager',
  'open-workspace-vars',
  'open-vault',
  'open-live-variables',
  'edit-live-variable',
  'edit-live-workflow',
  'create-live-variable',
  'create-live-workflow',
  'open-export-modal',
  'open-import-modal',
  'open-migrate-modal',
  'create-api-request',
] as const;

export type WorkspaceIntentKind = (typeof WORKSPACE_INTENT_KINDS)[number];
