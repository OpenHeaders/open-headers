/**
 * The names of the values a call has — one word a member, read by the
 * "when" picker of a mock's answer, the suggestion list's rows for
 * `{{call.…}}` and the readout over such a reference.
 */

import type { CallMemberKind } from '@openheaders/core/mock';
import type { MessageKey } from '@openheaders/i18n';

export const CALL_MEMBER_LABEL: Record<CallMemberKind, MessageKey> = {
  method: 'workbench.editors.mock.when.source.method',
  path: 'workbench.editors.mock.when.source.path',
  'path-value': 'workbench.editors.mock.when.source.pathValue',
  query: 'workbench.editors.mock.when.source.query',
  header: 'workbench.editors.mock.when.source.header',
  body: 'workbench.editors.mock.when.source.body',
  'body-value': 'workbench.editors.mock.when.source.bodyValue',
};
