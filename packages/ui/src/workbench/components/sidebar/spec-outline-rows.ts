/**
 * A spec's outline as the sidebar names it — what its rows are called
 * and how they are found again: a row's id from its spec and its part, a
 * group's wording, what a part's `+` reads, an operation's direction
 * mark, the row marked for an open tab, and which parts a filter
 * keeps. The spec's page and its preview word the same things the same
 * way from here. The rows themselves are `trees/specs`.
 */

import type { AsyncApiNamedComponentKind, AsyncApiOperationAction } from '@openheaders/core/asyncapi';
import type { Spec } from '@openheaders/core/types';
import type { MessageKey } from '@openheaders/i18n';
import type { Translate } from '@openheaders/ui/context/LocaleContext';
import type { SpecOutlineNode } from '../specs/spec-outline';
import type { SpecInsertTarget } from '../specs/spec-outline-insert';

/** The outline key of the Files group — beside the derived groups, never among them. */
export const SPEC_FILES_GROUP_KEY = 'files';

/** The node id of a spec's row — its tab's id. */
export function specNodeId(specUid: string): string {
  return `spec-${specUid}`;
}

/**
 * The node id of an outline row under its spec's. An outline key holds
 * what the document's author wrote (a path, a tag's name); the two
 * characters that would end a quoted attribute selector are written
 * out, since rows are found again by `[data-item-id="…"]`.
 */
export function specOutlineNodeId(specUid: string, outlineKey: string): string {
  const safe = outlineKey.replace(/["\\\n\r%]/g, (char) => `%${char.charCodeAt(0).toString(16).padStart(2, '0')}`);
  return `${specNodeId(specUid)}:${safe}`;
}

/**
 * The row marked for an open spec tab: the innermost row of the part
 * the tab says the sidebar marks (`spec-live-caret`) that shows. A mark
 * opens no row — where the part's own row sits under a closed one, the
 * closed one stands for it. Null for a tab that is no spec's, for one
 * that has said no mark, and while no row of the part shows: the spec's
 * own row then keeps the tab's selection.
 */
export function specMarkedRowId(
  activeTabId: string | null | undefined,
  marks: ReadonlyMap<string, readonly string[]>,
  rows: readonly { id: string }[],
): string | null {
  if (!activeTabId) return null;
  for (const [specUid, chain] of marks) {
    if (specNodeId(specUid) !== activeTabId) continue;
    const ids = chain.map((key) => specOutlineNodeId(specUid, key));
    let innermost = -1;
    for (const row of rows) {
      const at = ids.indexOf(row.id);
      if (at > innermost) innermost = at;
    }
    return innermost < 0 ? null : ids[innermost];
  }
  return null;
}

const GROUP_LABEL_KEYS: Record<string, MessageKey> = {
  servers: 'workbench.editors.spec.outline.groups.servers',
  tags: 'workbench.editors.spec.outline.groups.tags',
  paths: 'workbench.editors.spec.outline.groups.paths',
  webhooks: 'workbench.editors.spec.outline.groups.webhooks',
  components: 'workbench.editors.spec.outline.groups.components',
  'components:schemas': 'workbench.editors.spec.outline.groups.schemas',
  'components:securitySchemes': 'workbench.editors.spec.outline.groups.securitySchemes',
  'components:responses': 'workbench.editors.spec.outline.groups.responses',
  'components:examples': 'workbench.editors.spec.outline.groups.examples',
  'components:requestBodies': 'workbench.editors.spec.outline.groups.requestBodies',
  'components:headers': 'workbench.editors.spec.outline.groups.headers',
  'components:links': 'workbench.editors.spec.outline.groups.links',
  'components:callbacks': 'workbench.editors.spec.outline.groups.callbacks',
  'components:pathItems': 'workbench.editors.spec.outline.groups.pathItems',
  'components:mediaTypes': 'workbench.editors.spec.outline.groups.mediaTypes',
  'components:messages': 'workbench.editors.spec.outline.groups.messages',
  'components:servers': 'workbench.editors.spec.outline.groups.servers',
  'components:serverVariables': 'workbench.editors.spec.outline.groups.serverVariables',
  'components:channels': 'workbench.editors.spec.outline.groups.channels',
  'components:operations': 'workbench.editors.spec.outline.groups.operations',
  'components:replies': 'workbench.editors.spec.outline.groups.replies',
  'components:replyAddresses': 'workbench.editors.spec.outline.groups.replyAddresses',
  'components:parameters': 'workbench.editors.spec.outline.groups.parameters',
  'components:correlationIds': 'workbench.editors.spec.outline.groups.correlationIds',
  'components:operationTraits': 'workbench.editors.spec.outline.groups.operationTraits',
  'components:messageTraits': 'workbench.editors.spec.outline.groups.messageTraits',
  'components:tags': 'workbench.editors.spec.outline.groups.tags',
  'components:externalDocs': 'workbench.editors.spec.outline.groups.externalDocs',
  'components:serverBindings': 'workbench.editors.spec.outline.groups.serverBindings',
  'components:channelBindings': 'workbench.editors.spec.outline.groups.channelBindings',
  'components:operationBindings': 'workbench.editors.spec.outline.groups.operationBindings',
  'components:messageBindings': 'workbench.editors.spec.outline.groups.messageBindings',
  security: 'workbench.editors.spec.outline.groups.security',
  package: 'workbench.editors.spec.outline.groups.package',
  imports: 'workbench.editors.spec.outline.groups.imports',
  services: 'workbench.editors.spec.outline.groups.services',
  messages: 'workbench.editors.spec.outline.groups.messages',
  enums: 'workbench.editors.spec.outline.groups.enums',
  channels: 'workbench.editors.spec.outline.groups.channels',
  operations: 'workbench.editors.spec.outline.groups.operations',
  query: 'workbench.editors.spec.outline.groups.query',
  mutation: 'workbench.editors.spec.outline.groups.mutation',
  subscription: 'workbench.editors.spec.outline.groups.subscription',
  types: 'workbench.editors.spec.outline.groups.types',
  interfaces: 'workbench.editors.spec.outline.groups.interfaces',
  unions: 'workbench.editors.spec.outline.groups.unions',
  inputs: 'workbench.editors.spec.outline.groups.inputs',
  scalars: 'workbench.editors.spec.outline.groups.scalars',
  directives: 'workbench.editors.spec.outline.groups.directives',
  [SPEC_FILES_GROUP_KEY]: 'workbench.editors.spec.outline.groups.files',
};

/** A group's name as its row words it; null for a group that has no wording of its own. */
export function specOutlineGroupLabel(groupKey: string, t: Translate): string | null {
  return Object.hasOwn(GROUP_LABEL_KEYS, groupKey) ? t(GROUP_LABEL_KEYS[groupKey]) : null;
}

/** What a part's `+` reads, by what it adds — which part takes what is the outline's to say. */
const INSERT_LABEL_KEYS: Record<Exclude<SpecInsertTarget['kind'], 'asyncComponent'>, MessageKey> = {
  server: 'workbench.editors.spec.outline.add.server',
  tag: 'workbench.editors.spec.outline.add.tag',
  path: 'workbench.editors.spec.outline.add.path',
  operation: 'workbench.editors.spec.outline.add.operation',
  schema: 'workbench.editors.spec.outline.add.schema',
  securityScheme: 'workbench.editors.spec.outline.add.securityScheme',
  securityRequirement: 'workbench.editors.spec.outline.add.securityRequirement',
  asyncServer: 'workbench.editors.spec.outline.add.server',
  asyncChannel: 'workbench.editors.spec.outline.add.channel',
  asyncOperation: 'workbench.editors.spec.outline.add.operation',
  asyncSchema: 'workbench.editors.spec.outline.add.schema',
  asyncMessage: 'workbench.editors.spec.outline.add.message',
  asyncTag: 'workbench.editors.spec.outline.add.tag',
  graphqlField: 'workbench.editors.spec.outline.add.field',
  graphqlType: 'workbench.editors.spec.outline.add.type',
  graphqlInterface: 'workbench.editors.spec.outline.add.interface',
  graphqlUnion: 'workbench.editors.spec.outline.add.union',
  graphqlEnum: 'workbench.editors.spec.outline.add.enum',
  graphqlInput: 'workbench.editors.spec.outline.add.input',
  graphqlScalar: 'workbench.editors.spec.outline.add.scalar',
  graphqlDirective: 'workbench.editors.spec.outline.add.directive',
  protoService: 'workbench.editors.spec.outline.add.service',
  protoMessage: 'workbench.editors.spec.outline.add.message',
  protoEnum: 'workbench.editors.spec.outline.add.enum',
  protoRpc: 'workbench.editors.spec.outline.add.rpc',
};

/** The same for an AsyncAPI reusable part, by its section of `components`. */
const COMPONENT_INSERT_LABEL_KEYS: Record<AsyncApiNamedComponentKind, MessageKey> = {
  securitySchemes: 'workbench.editors.spec.outline.add.securityScheme',
  servers: 'workbench.editors.spec.outline.add.server',
  serverVariables: 'workbench.editors.spec.outline.add.serverVariable',
  channels: 'workbench.editors.spec.outline.add.channel',
  operations: 'workbench.editors.spec.outline.add.operation',
  replies: 'workbench.editors.spec.outline.add.reply',
  replyAddresses: 'workbench.editors.spec.outline.add.replyAddress',
  parameters: 'workbench.editors.spec.outline.add.parameter',
  correlationIds: 'workbench.editors.spec.outline.add.correlationId',
  operationTraits: 'workbench.editors.spec.outline.add.operationTrait',
  messageTraits: 'workbench.editors.spec.outline.add.messageTrait',
  tags: 'workbench.editors.spec.outline.add.tag',
  externalDocs: 'workbench.editors.spec.outline.add.externalDocs',
  serverBindings: 'workbench.editors.spec.outline.add.serverBinding',
  channelBindings: 'workbench.editors.spec.outline.add.channelBinding',
  operationBindings: 'workbench.editors.spec.outline.add.operationBinding',
  messageBindings: 'workbench.editors.spec.outline.add.messageBinding',
};

/** What an Add reads, wherever it is offered: on a row's `+` here, at a head of the spec's page. */
export function specInsertLabel(target: SpecInsertTarget, t: Translate): string {
  return t(
    target.kind === 'asyncComponent' ? COMPONENT_INSERT_LABEL_KEYS[target.section] : INSERT_LABEL_KEYS[target.kind],
  );
}

/** Direction glyph per AsyncAPI operation action. */
const ACTION_GLYPHS: Record<AsyncApiOperationAction, string> = {
  send: '↑',
  receive: '↓',
};

const ACTION_LABEL_KEYS: Record<AsyncApiOperationAction, MessageKey> = {
  send: 'workbench.editors.spec.outline.action.send',
  receive: 'workbench.editors.spec.outline.action.receive',
};

/** An operation's direction as its row marks it: the glyph, and the word that names it. */
export function specOutlineActionMark(action: AsyncApiOperationAction, t: Translate): { glyph: string; label: string } {
  return { glyph: ACTION_GLYPHS[action], label: t(ACTION_LABEL_KEYS[action]) };
}

/** Whether a filter keeps a part: by its own name, or by a part it holds. A group's label is structure, not a name. */
export function specPartMatches(node: SpecOutlineNode, lowerFilter: string): boolean {
  if (node.kind !== 'group' && node.label.toLowerCase().includes(lowerFilter)) return true;
  return node.children.some((child) => specPartMatches(child, lowerFilter));
}

/** Whether a filter that does not match the spec's own name still keeps the spec, by one of its rows. */
export function specOutlineMatches(
  spec: Spec,
  groups: readonly SpecOutlineNode[] | null,
  lowerFilter: string,
): boolean {
  return (
    (groups ?? []).some((group) => specPartMatches(group, lowerFilter)) ||
    spec.files.some((file) => file.fileName.toLowerCase().includes(lowerFilter))
  );
}

/** Every row of a spec that opens — its own, each part that holds parts, Files — for Expand All. */
export function specExpandableRowIds(spec: Spec, groups: readonly SpecOutlineNode[] | null): string[] {
  if (spec.files.length === 0) return [];
  const ids = [specNodeId(spec.uid), specOutlineNodeId(spec.uid, SPEC_FILES_GROUP_KEY)];
  const pending = [...(groups ?? [])];
  for (let node = pending.pop(); node !== undefined; node = pending.pop()) {
    if (node.children.length === 0) continue;
    ids.push(specOutlineNodeId(spec.uid, node.key));
    pending.push(...node.children);
  }
  return ids;
}
