/**
 * A spec's outline as sidebar rows — the rows under a spec's own row.
 *
 * One row a part: a group (Servers, Paths, Components …) leads with its
 * glyph; an operation leads with the request tree's method tag; a plain
 * name leads with nothing, so it sits under its group's label. A row
 * ends with nothing but what its own part says: a field's type, a
 * server's protocol, the root file's mark. Files is the last group — the spec's
 * own files, the root one marked. A row's click puts the caret of the
 * spec's tab on the part (opening the tab where it is closed); a part
 * that takes a new one offers it on `+`. The other way round, the row
 * of the part the tab's caret is in reads as the selected one.
 *
 * Pure over the outline it is handed: the groups come from the open
 * tab's text or the saved text, decided by the caller. Which part takes
 * a new one is the outline's word; whether the text takes any is read
 * the same way as the groups: by what the text is written in, the open
 * tab's word before the saved text's.
 */

import { DeleteOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons';
import type { AsyncApiNamedComponentKind, AsyncApiOperationAction } from '@openheaders/core/asyncapi';
import type { ProtoStreamingShape } from '@openheaders/core/proto';
import type { Spec, SpecFile } from '@openheaders/core/types';
import type { MessageKey } from '@openheaders/i18n';
import type { Translate } from '@openheaders/ui/context/LocaleContext';
import {
  ComponentsIcon,
  FilesIcon,
  type GlyphIconProps,
  LockIcon,
  RouteIcon,
  SchemaIcon,
  ServerIcon,
  ShieldIcon,
  TagIcon,
} from '@openheaders/ui/shared/icons';
import type React from 'react';
import { type SpecOutlineNode, specFileOutlineKey } from '../specs/spec-outline';
import { type SpecInsertTarget, specAcceptsInserts } from '../specs/spec-outline-insert';
import { specRootFile } from '../specs/spec-root-file';
import { type SpecTextSyntax, specFileSyntax } from '../specs/spec-text-syntax';
import type { RowOffers } from '../../offers/row-offers';
import { composeBadge, methodTag, routeTag } from './icons';
import { offeredRowWrites } from './offered-row';
import type { TreeNode } from './types';

const QUIET = 'var(--ant-color-text-tertiary, #999)';

/** The outline key of the Files group — beside the derived groups, never among them. */
const FILES_GROUP_KEY = 'files';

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
 * The row an open spec tab's caret is on: the innermost row of the
 * caret's part that shows. A caret opens no row — where the part's own
 * row sits under a closed one, the closed one stands for it. Null for a
 * tab that is no spec's, and while no row of the part shows: the spec's
 * own row then keeps the tab's selection.
 */
export function specCaretRowId(
  activeTabId: string | null | undefined,
  carets: ReadonlyMap<string, readonly string[]>,
  rows: readonly { id: string }[],
): string | null {
  if (!activeTabId) return null;
  for (const [specUid, chain] of carets) {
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
  [FILES_GROUP_KEY]: 'workbench.editors.spec.outline.groups.files',
};

/** A group's name as its row words it; null for a group that has no wording of its own. */
export function specOutlineGroupLabel(groupKey: string, t: Translate): string | null {
  return Object.hasOwn(GROUP_LABEL_KEYS, groupKey) ? t(GROUP_LABEL_KEYS[groupKey]) : null;
}

/**
 * A group's glyph says what kind of group it is, so the four formats
 * share one small set: where a document is served, what a client calls,
 * what is defined, what holds other groups, what a call must carry.
 */
const GROUP_GLYPHS: Record<string, React.FC<GlyphIconProps>> = {
  servers: ServerIcon,
  tags: TagIcon,
  paths: RouteIcon,
  webhooks: RouteIcon,
  components: ComponentsIcon,
  'components:schemas': SchemaIcon,
  'components:securitySchemes': LockIcon,
  'components:responses': SchemaIcon,
  'components:examples': SchemaIcon,
  'components:requestBodies': SchemaIcon,
  'components:headers': SchemaIcon,
  'components:links': SchemaIcon,
  'components:callbacks': RouteIcon,
  'components:pathItems': RouteIcon,
  'components:mediaTypes': SchemaIcon,
  'components:messages': SchemaIcon,
  'components:servers': ServerIcon,
  'components:serverVariables': SchemaIcon,
  'components:channels': RouteIcon,
  'components:operations': RouteIcon,
  'components:replies': SchemaIcon,
  'components:replyAddresses': SchemaIcon,
  'components:parameters': SchemaIcon,
  'components:correlationIds': SchemaIcon,
  'components:operationTraits': SchemaIcon,
  'components:messageTraits': SchemaIcon,
  'components:tags': TagIcon,
  'components:externalDocs': FilesIcon,
  'components:serverBindings': SchemaIcon,
  'components:channelBindings': SchemaIcon,
  'components:operationBindings': SchemaIcon,
  'components:messageBindings': SchemaIcon,
  security: ShieldIcon,
  package: ComponentsIcon,
  imports: FilesIcon,
  services: RouteIcon,
  messages: SchemaIcon,
  enums: SchemaIcon,
  channels: RouteIcon,
  operations: RouteIcon,
  query: RouteIcon,
  mutation: RouteIcon,
  subscription: RouteIcon,
  types: SchemaIcon,
  interfaces: SchemaIcon,
  unions: SchemaIcon,
  inputs: SchemaIcon,
  scalars: SchemaIcon,
  directives: TagIcon,
  [FILES_GROUP_KEY]: FilesIcon,
};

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

/** Call-shape glyph per streaming shape (rpc rows). */
const STREAMING_GLYPHS: Record<ProtoStreamingShape, string> = {
  unary: '→',
  'server-streaming': '⇊',
  'client-streaming': '⇈',
  'bidi-streaming': '⇅',
};

const STREAMING_LABEL_KEYS: Record<ProtoStreamingShape, MessageKey> = {
  unary: 'workbench.editors.spec.outline.streaming.unary',
  'server-streaming': 'workbench.editors.spec.outline.streaming.server',
  'client-streaming': 'workbench.editors.spec.outline.streaming.client',
  'bidi-streaming': 'workbench.editors.spec.outline.streaming.bidi',
};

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

/** A glyph in the method tag's column, named by its title — a call's shape or direction. */
function glyphTag(glyph: string, title: string, testId: string): React.ReactNode {
  return (
    <span key="glyph" title={title} data-testid={testId} style={{ display: 'inline-flex', flexShrink: 0 }}>
      {routeTag(glyph)}
    </span>
  );
}

/** The glyph column left empty: a plain name steps in under its group's name. */
const PLAIN_SLOT = <span key="glyph" aria-hidden style={{ width: 12, flexShrink: 0 }} />;

function groupGlyph(groupKey: string): React.ReactNode {
  const Glyph = GROUP_GLYPHS[groupKey];
  return Glyph === undefined ? null : <Glyph key="glyph" style={{ color: QUIET, fontSize: 12 }} />;
}

/** Quiet text at the row's end that gives way to the label: a field's declared type. */
function endText(text: string): React.ReactNode {
  return (
    <span
      className="rules-sidebar-item-badge"
      style={{
        marginLeft: 'auto',
        maxWidth: '50%',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
        fontSize: 9,
        fontFamily: "'SF Mono', monospace",
        color: QUIET,
      }}
    >
      {text}
    </span>
  );
}

function entryIcon(node: SpecOutlineNode, t: Translate): React.ReactNode {
  if (node.kind === 'operation' && node.method !== undefined) return methodTag(node.method);
  if (node.kind === 'rpc' && node.streaming !== undefined) {
    return glyphTag(
      STREAMING_GLYPHS[node.streaming],
      t(STREAMING_LABEL_KEYS[node.streaming]),
      `spec-outline-rpc-${node.streaming}`,
    );
  }
  if (node.kind === 'operation' && node.action !== undefined) {
    const { glyph, label } = specOutlineActionMark(node.action, t);
    return glyphTag(glyph, label, `spec-outline-op-${node.action}`);
  }
  return PLAIN_SLOT;
}

export interface SpecOutlineRowsParams {
  spec: Spec;
  /** The spec's outline groups — null while its text does not parse. */
  groups: readonly SpecOutlineNode[] | null;
  /** What the spec's open tab says its text is written in; null with no tab — the saved text then says. */
  liveSyntax: SpecTextSyntax | null;
  /** Lower-cased filter the rows are cut to; empty keeps every row its expansion shows. */
  lowerFilter: string;
  isExpandedKey: (id: string) => boolean;
  toggleExpand: (id: string) => void;
  t: Translate;
  /** Open the spec's tab. */
  onOpenSpec: () => void;
  /** Open the spec's tab with the caret on a part. */
  onReveal: (outlineKey: string) => void;
  /** Open the spec's tab and add a part to its text. */
  onInsert: (target: SpecInsertTarget) => void;
  /** What the person may do to a file's row. A group's "+" adds text to
   *  the open tab's draft and stays for everyone. */
  fileOffers: RowOffers['specs']['file'];
  setRenamingId: (id: string | null) => void;
  confirmDelete: (name: string, onConfirm: () => void) => void;
  renameFile: (file: SpecFile, fileName: string) => void;
  makeRootFile: (file: SpecFile) => void;
  deleteFile: (file: SpecFile) => void;
}

/** Whether a filter keeps a part: by its own name, or by a part it holds. A group's label is structure, not a name. */
function partMatches(node: SpecOutlineNode, lowerFilter: string): boolean {
  if (node.kind !== 'group' && node.label.toLowerCase().includes(lowerFilter)) return true;
  return node.children.some((child) => partMatches(child, lowerFilter));
}

/** Whether a filter that does not match the spec's own name still keeps the spec, by one of its rows. */
export function specOutlineMatches(
  spec: Spec,
  groups: readonly SpecOutlineNode[] | null,
  lowerFilter: string,
): boolean {
  return (
    (groups ?? []).some((group) => partMatches(group, lowerFilter)) ||
    spec.files.some((file) => file.fileName.toLowerCase().includes(lowerFilter))
  );
}

/** Every row of a spec that opens — its own, each part that holds parts, Files — for Expand All. */
export function specExpandableRowIds(spec: Spec, groups: readonly SpecOutlineNode[] | null): string[] {
  if (spec.files.length === 0) return [];
  const ids = [specNodeId(spec.uid), specOutlineNodeId(spec.uid, FILES_GROUP_KEY)];
  const pending = [...(groups ?? [])];
  for (let node = pending.pop(); node !== undefined; node = pending.pop()) {
    if (node.children.length === 0) continue;
    ids.push(specOutlineNodeId(spec.uid, node.key));
    pending.push(...node.children);
  }
  return ids;
}

/** The rows under a spec's row, in display order — only the ones its expansion (or a live filter) shows. */
export function buildSpecOutlineRows(p: SpecOutlineRowsParams): TreeNode[] {
  const rows: TreeNode[] = [];
  const specId = specNodeId(p.spec.uid);
  const rootFile = specRootFile(p.spec);
  const acceptsInserts =
    rootFile !== null && specAcceptsInserts(p.spec.format, p.liveSyntax ?? specFileSyntax(rootFile));

  const addMenu = (target: SpecInsertTarget): Pick<TreeNode, 'canAddChild' | 'addMenuItems'> => ({
    canAddChild: true,
    addMenuItems: [
      {
        key: 'add',
        icon: <PlusOutlined />,
        label: specInsertLabel(target, p.t),
        onClick: () => p.onInsert(target),
      },
    ],
  });

  const walk = (node: SpecOutlineNode, depth: number, parentId: string, parentLabel: string, cut: boolean): void => {
    if (cut && !partMatches(node, p.lowerFilter)) return;
    // A part the filter names shows whole; a part kept for what it holds shows only that.
    const cutBelow = cut && (node.kind === 'group' || !node.label.toLowerCase().includes(p.lowerFilter));
    const children = cutBelow ? node.children.filter((child) => partMatches(child, p.lowerFilter)) : node.children;
    const id = specOutlineNodeId(p.spec.uid, node.key);
    const isGroup = node.kind === 'group';
    const expandable = children.length > 0;
    const insert = acceptsInserts ? node.insert : undefined;
    const label = isGroup
      ? (specOutlineGroupLabel(node.key, p.t) ?? node.label)
      : // An operation with no summary reads as the request it would generate: its method and path.
        node.method !== undefined && node.label === node.method
        ? parentLabel
        : node.label;
    rows.push({
      id,
      kind: 'leaf',
      label,
      depth,
      expandable,
      parentId,
      icon: isGroup ? groupGlyph(node.key) : entryIcon(node, p.t),
      badge:
        node.typeText !== undefined
          ? endText(node.typeText)
          : node.protocol !== undefined
            ? composeBadge({ label: node.protocol.toUpperCase(), color: QUIET }, null, undefined, p.t)
            : undefined,
      ...(node.deprecated === true ? { labelStruck: true } : {}),
      canRename: false,
      canDelete: false,
      canAddChild: false,
      ...(insert !== undefined ? addMenu(insert) : {}),
      onOpen: () => {
        if (expandable) p.toggleExpand(id);
        if (node.offset !== null) p.onReveal(node.key);
        else p.onOpenSpec();
      },
    });
    if (!expandable || !p.isExpandedKey(id)) return;
    for (const child of children) walk(child, depth + 1, id, label, cutBelow);
  };

  const cut = p.lowerFilter !== '';
  for (const group of p.groups ?? []) walk(group, 1, specId, '', cut);

  const files = cut ? p.spec.files.filter((file) => file.fileName.toLowerCase().includes(p.lowerFilter)) : p.spec.files;
  if (files.length === 0) return rows;
  const filesId = specOutlineNodeId(p.spec.uid, FILES_GROUP_KEY);
  rows.push({
    id: filesId,
    kind: 'leaf',
    label: p.t(GROUP_LABEL_KEYS[FILES_GROUP_KEY]),
    depth: 1,
    expandable: true,
    parentId: specId,
    icon: groupGlyph(FILES_GROUP_KEY),
    canRename: false,
    canDelete: false,
    canAddChild: false,
    onOpen: () => {
      p.toggleExpand(filesId);
      p.onOpenSpec();
    },
  });
  if (!p.isExpandedKey(filesId)) return rows;
  for (const file of files) {
    const fileKey = specFileOutlineKey(file.uid);
    const id = specOutlineNodeId(p.spec.uid, fileKey);
    const isRoot = file.uid === rootFile?.uid;
    const remove = () => p.confirmDelete(file.fileName, () => p.deleteFile(file));
    // The root file is nobody's to delete or to make root again.
    const mayRemove = p.fileOffers.remove && !isRoot;
    const mayMakeRoot = p.fileOffers.makeRoot && !isRoot;
    rows.push({
      id,
      kind: 'leaf',
      label: file.fileName,
      depth: 2,
      expandable: false,
      parentId: filesId,
      icon: PLAIN_SLOT,
      badge: isRoot
        ? composeBadge({ label: p.t('workbench.editors.spec.outline.rootBadge'), color: QUIET }, null, undefined, p.t)
        : undefined,
      canAddChild: false,
      onOpen: () => p.onReveal(fileKey),
      ...offeredRowWrites(
        { rename: p.fileOffers.rename, remove: mayRemove },
        { onRename: (fileName: string) => p.renameFile(file, fileName), onDelete: remove },
      ),
      actionMenuItems: [
        ...(p.fileOffers.rename
          ? [
              {
                key: 'rename',
                icon: <EditOutlined />,
                label: p.t('workbench.sidebar.menu.rename'),
                onClick: () => p.setRenamingId(id),
              },
            ]
          : []),
        ...(mayMakeRoot
          ? [
              {
                key: 'make-root',
                label: p.t('workbench.editors.spec.outline.makeRoot'),
                onClick: () => p.makeRootFile(file),
              },
            ]
          : []),
        ...(mayRemove
          ? [
              {
                key: 'delete',
                icon: <DeleteOutlined />,
                label: p.t('workbench.sidebar.menu.delete'),
                danger: true,
                onClick: remove,
              },
            ]
          : []),
      ],
    });
  }
  return rows;
}
