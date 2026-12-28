/**
 * The face of a row of the Specs list.
 *
 * A spec's row is led by its format's word and the version its text
 * declares and ended, in the quiet text of a row's own facts, by the
 * request kinds it feeds, then the dot of a tab that holds unsaved work. Under it one row a part: a group (Servers,
 * Paths, Components …) leads with its glyph; an operation leads with the
 * request tree's method tag; a plain name leads with nothing, so it sits
 * under its group's label. A row ends with nothing but what its own part
 * says: a field's type, a server's protocol, the root file's mark.
 *
 * Opening a spec's row opens its tab and toggles its outline; a part's
 * click puts the caret of the spec's tab on the part (opening the tab
 * where it is closed); a part that takes a new one offers it on `+`.
 */

import { DeleteOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons';
import type { ProtoStreamingShape } from '@openheaders/core/proto';
import { SPEC_ENTITY_TYPE } from '@openheaders/core/sync';
import type { SpecFile } from '@openheaders/core/types';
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
import type { RowOffers } from '../../../../offers/row-offers';
import { requestKindMeta } from '../../../../request-kind-menu';
import { postSpecEditorCommand } from '../../../specs/spec-editor-commands';
import { type SpecOutlineNode, specFileOutlineKey } from '../../../specs/spec-outline';
import { composeBadge, methodTag, routeTag, specFormatTag } from '../../icons';
import { offeredRowWrites } from '../../offered-row';
import { SPEC_FILES_GROUP_KEY, specInsertLabel, specOutlineActionMark } from '../../spec-outline-rows';
import type { TreeNode } from '../../types';
import { placeOf } from '../row-place';
import type { SpecFacts, SpecFileFacts, SpecPartFacts, SpecsRow } from './spec-rows';

const QUIET = 'var(--ant-color-text-tertiary, #999)';

/** What a row does when it is pressed — see `RulesTreeActions`. */
export interface SpecListActions {
  toggleExpand: (id: string) => void;
  setRenamingId: (id: string | null) => void;
  confirmDelete: (name: string, onConfirm: () => void) => void;
  renameSpec: (uid: string, name: string) => Promise<unknown> | unknown;
  deleteSpec: (uid: string) => Promise<unknown> | unknown;
  renameSpecFile: (specUid: string, file: SpecFile, fileName: string) => Promise<unknown> | unknown;
  makeSpecRootFile: (specUid: string, fileUid: string) => Promise<unknown> | unknown;
  deleteSpecFile: (specUid: string, fileUid: string) => Promise<unknown> | unknown;
  onSelectSpec?: (uid: string, name: string, autoRename?: boolean) => void;
}

export interface SpecsFaceContext {
  /** What the person may do to a spec's row and to a row of its files. A group's "+" adds text to the open tab's draft and stays for everyone. */
  readonly offers: RowOffers['specs'];
  readonly t: Translate;
  /** The tone of a row's unsaved dot. */
  readonly dirtyTone: string;
  /** The actions behind the door: each calls the function handed last. */
  readonly act: SpecListActions;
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
  [SPEC_FILES_GROUP_KEY]: FilesIcon,
};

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

const NO_WRITES: Pick<TreeNode, 'canRename' | 'canDelete' | 'canAddChild'> = {
  canRename: false,
  canDelete: false,
  canAddChild: false,
};

function specFace(row: SpecsRow, facts: SpecFacts, ctx: SpecsFaceContext): TreeNode {
  const { act, t } = ctx;
  const { spec } = facts;
  return {
    ...placeOf(row),
    icon: specFormatTag(facts.word, facts.version, facts.formatLabel),
    badge: composeBadge(
      facts.drifted
        ? { label: t('workbench.sidebar.badge.specDrift'), color: 'var(--ant-color-warning, #faad14)' }
        : null,
      facts.dirty ? ctx.dirtyTone : null,
      facts.kinds.map(requestKindMeta).map((kind) => ({ label: kind.code, color: QUIET, title: t(kind.labelKey) })),
      t,
    ),
    canAddChild: false,
    onOpen: () => {
      if (row.expandable) act.toggleExpand(row.id);
      act.onSelectSpec?.(spec.uid, spec.name);
    },
    ...offeredRowWrites(ctx.offers.spec, {
      onRename: async (name: string) => {
        void act.renameSpec(spec.uid, name);
      },
      onDelete: () =>
        act.confirmDelete(spec.name, () => {
          void act.deleteSpec(spec.uid);
        }),
    }),
    awareness: { entityType: SPEC_ENTITY_TYPE, entityId: spec.uid },
  };
}

function partFace(row: SpecsRow, facts: SpecPartFacts, ctx: SpecsFaceContext): TreeNode {
  const { act, t } = ctx;
  const { node, insert } = facts;
  const openSpec = () => act.onSelectSpec?.(facts.specUid, facts.specName);
  return {
    ...placeOf(row),
    icon: node.kind === 'group' ? groupGlyph(node.key) : entryIcon(node, t),
    badge:
      node.typeText !== undefined
        ? endText(node.typeText)
        : node.protocol !== undefined
          ? composeBadge({ label: node.protocol.toUpperCase(), color: QUIET }, null, undefined, t)
          : undefined,
    ...(node.deprecated === true ? { labelStruck: true } : {}),
    ...NO_WRITES,
    ...(insert !== undefined
      ? {
          canAddChild: true,
          addMenuItems: [
            {
              key: 'add',
              icon: <PlusOutlined />,
              label: specInsertLabel(insert, t),
              onClick: () => {
                postSpecEditorCommand(facts.specUid, { kind: 'insert', target: insert, fromRows: true });
                openSpec();
              },
            },
          ],
        }
      : {}),
    onOpen: () => {
      if (row.expandable) act.toggleExpand(row.id);
      if (node.offset !== null) {
        postSpecEditorCommand(facts.specUid, { kind: 'reveal', outlineKey: node.key, fromRows: true });
      }
      openSpec();
    },
  };
}

function fileFace(row: SpecsRow, facts: SpecFileFacts, ctx: SpecsFaceContext): TreeNode {
  const { act, t } = ctx;
  const { file, isRoot } = facts;
  const offers = ctx.offers.file;
  const remove = () =>
    act.confirmDelete(file.fileName, () => {
      void act.deleteSpecFile(facts.specUid, file.uid);
    });
  // The root file is nobody's to delete or to make root again.
  const mayRemove = offers.remove && !isRoot;
  const mayMakeRoot = offers.makeRoot && !isRoot;
  return {
    ...placeOf(row),
    icon: PLAIN_SLOT,
    badge: isRoot
      ? composeBadge({ label: t('workbench.editors.spec.outline.rootBadge'), color: QUIET }, null, undefined, t)
      : undefined,
    canAddChild: false,
    onOpen: () => {
      postSpecEditorCommand(facts.specUid, {
        kind: 'reveal',
        outlineKey: specFileOutlineKey(file.uid),
        fromRows: true,
      });
      act.onSelectSpec?.(facts.specUid, facts.specName);
    },
    ...offeredRowWrites(
      { rename: offers.rename, remove: mayRemove },
      {
        onRename: (fileName: string) => {
          void act.renameSpecFile(facts.specUid, file, fileName);
        },
        onDelete: remove,
      },
    ),
    actionMenuItems: [
      ...(offers.rename
        ? [
            {
              key: 'rename',
              icon: <EditOutlined />,
              label: t('workbench.sidebar.menu.rename'),
              onClick: () => act.setRenamingId(row.id),
            },
          ]
        : []),
      ...(mayMakeRoot
        ? [
            {
              key: 'make-root',
              label: t('workbench.editors.spec.outline.makeRoot'),
              onClick: () => {
                void act.makeSpecRootFile(facts.specUid, file.uid);
              },
            },
          ]
        : []),
      ...(mayRemove
        ? [
            {
              key: 'delete',
              icon: <DeleteOutlined />,
              label: t('workbench.sidebar.menu.delete'),
              danger: true,
              onClick: remove,
            },
          ]
        : []),
    ],
  };
}

export function specsFace(row: SpecsRow, ctx: SpecsFaceContext): TreeNode {
  const facts = row.of;
  switch (facts.type) {
    case 'spec':
      return specFace(row, facts, ctx);
    case 'part':
      return partFace(row, facts, ctx);
    case 'file':
      return fileFace(row, facts, ctx);
    case 'files':
      return {
        ...placeOf(row),
        icon: groupGlyph(SPEC_FILES_GROUP_KEY),
        ...NO_WRITES,
        onOpen: () => {
          ctx.act.toggleExpand(row.id);
          ctx.act.onSelectSpec?.(facts.specUid, facts.specName);
        },
      };
  }
}
