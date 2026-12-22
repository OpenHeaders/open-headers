/**
 * Dispatch table — merges every domain handler map into one
 * `message.type` → handler lookup consumed by the router (`index.ts`).
 *
 * Keys are disjoint across domains; a collision would silently shadow
 * (later spread wins), so keep each handler's type owned by one module.
 */

import { arrivalTrustHandlers } from './handlers/arrival-trust';
import { connectionHandlers } from './handlers/connection';
import { cookieJarHandlers } from './handlers/cookie-jar';
import { delegatedSocketHandlers } from './handlers/delegated-sockets';
import { diagnosticsHandlers } from './handlers/diagnostics';
import { environmentHandlers } from './handlers/environments';
import { errorReportHandlers } from './handlers/error-reports';
import { exportImportHandlers } from './handlers/export-import';
import { fileHandlers } from './handlers/files';
import { importReportHandlers } from './handlers/import-reports';
import { liveHandlers } from './handlers/live';
import { migrationHandlers } from './handlers/migration';
import { miscHandlers } from './handlers/misc';
import { mockHandlers } from './handlers/mocks';
import { navigationHandlers } from './handlers/navigation';
import { oauthHandlers } from './handlers/oauth';
import { observabilityHandlers } from './handlers/observability';
import { pageRulesHandlers } from './handlers/page-rules';
import { productTelemetryHandlers } from './handlers/product-telemetry';
import { requestHandlers } from './handlers/requests';
import { ruleHandlers } from './handlers/rules';
import { secretManagerHandlers } from './handlers/secret-managers';
import { serverSignInHandlers } from './handlers/server-sign-in';
import { storageInspectorHandlers } from './handlers/storage-inspector';
import { telemetryHandlers } from './handlers/telemetry';
import { templateHandlers } from './handlers/templates';
import { totpHandlers } from './handlers/totp';
import { workspaceServerHandlers } from './handlers/workspace-server';
import { workspaceHandlers } from './handlers/workspaces';
import type { HandlerMap } from './types';

export const registry: HandlerMap = {
  ...connectionHandlers,
  ...workspaceHandlers,
  ...workspaceServerHandlers,
  ...exportImportHandlers,
  ...arrivalTrustHandlers,
  ...navigationHandlers,
  ...environmentHandlers,
  ...requestHandlers,
  ...delegatedSocketHandlers,
  ...ruleHandlers,
  ...secretManagerHandlers,
  ...totpHandlers,
  ...telemetryHandlers,
  ...pageRulesHandlers,
  ...templateHandlers,
  ...observabilityHandlers,
  ...productTelemetryHandlers,
  ...errorReportHandlers,
  ...diagnosticsHandlers,
  ...importReportHandlers,
  ...migrationHandlers,
  ...fileHandlers,
  ...oauthHandlers,
  ...serverSignInHandlers,
  ...liveHandlers,
  ...mockHandlers,
  ...storageInspectorHandlers,
  ...cookieJarHandlers,
  ...miscHandlers,
};
