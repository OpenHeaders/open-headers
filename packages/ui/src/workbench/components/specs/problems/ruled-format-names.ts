/**
 * A format's own name, as every sentence about its rules says it — it
 * rides raw in every language.
 */

import type { RuledFormat } from '@openheaders/spec-rules/finding';

export const RULED_FORMAT_NAMES: Record<RuledFormat, string> = { openapi: 'OpenAPI', asyncapi: 'AsyncAPI' };
