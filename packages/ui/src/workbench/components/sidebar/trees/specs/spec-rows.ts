/**
 * The Specs list's rows: a row a spec, and under an open one its
 * outline — a row a part, the parts a part holds under it while it is
 * open — with Files as the last group: the spec's own files.
 *
 * Pure over the outlines it is handed: a spec's groups come from its
 * open tab's text or its saved text, decided by the reader, and are
 * asked for only where a row or a filter needs them. The filter keeps a
 * spec by its name with every row, or by a part's name with that part
 * alone.
 */

import type { Spec, SpecFile } from '@openheaders/core/types';
import type { Translate } from '@openheaders/ui/context/LocaleContext';
import { specFormatLabel, specFormatMark } from '../../../specs/spec-format-labels';
import type { SpecLiveOutline } from '../../../specs/spec-live-outline';
import { type SpecOutlineNode, specFileOutlineKey } from '../../../specs/spec-outline';
import { type SpecInsertTarget, specAcceptsInserts } from '../../../specs/spec-outline-insert';
import { specRequestKinds } from '../../../specs/spec-request-kinds';
import { specRootFile } from '../../../specs/spec-root-file';
import { specSaidVersion } from '../../../specs/spec-said-version';
import type { SpecCreateKind } from '../../../specs/spec-scaffold';
import { specFileSyntax } from '../../../specs/spec-text-syntax';
import type { TreeRow } from '../../rows/tree-row';
import {
  SPEC_FILES_GROUP_KEY,
  specNodeId,
  specOutlineGroupLabel,
  specOutlineMatches,
  specOutlineNodeId,
  specPartMatches,
} from '../../spec-outline-rows';
import type { SpecOutlineReader } from '../../useSpecOutlines';

export const SPECS_TREE = 'specs';

export interface SpecFacts {
  readonly type: 'spec';
  readonly spec: Spec;
  /** The format's word and the version its text declares — the row's mark. */
  readonly word: string;
  readonly version: string | null;
  /** The format's full name, said at a hover of the mark. */
  readonly formatLabel: string;
  /** The request kinds the spec feeds, said at the row's end. */
  readonly kinds: readonly SpecCreateKind[];
  /** A collection made from the spec has drifted from it. */
  readonly drifted: boolean;
  /** The spec's tab holds unsaved work. */
  readonly dirty: boolean;
}

/** What every row under a spec's knows of the spec. */
interface UnderSpec {
  readonly specUid: string;
  readonly specName: string;
}

export interface SpecPartFacts extends UnderSpec {
  readonly type: 'part';
  readonly node: SpecOutlineNode;
  /** What the part's `+` adds, where the text takes a new one. */
  readonly insert: SpecInsertTarget | undefined;
}

export interface SpecFilesFacts extends UnderSpec {
  readonly type: 'files';
}

export interface SpecFileFacts extends UnderSpec {
  readonly type: 'file';
  readonly file: SpecFile;
  readonly isRoot: boolean;
}

export interface SpecsRow extends TreeRow {
  readonly tree: typeof SPECS_TREE;
  readonly of: SpecFacts | SpecPartFacts | SpecFilesFacts | SpecFileFacts;
}

export function isSpecsRow(row: TreeRow): row is SpecsRow {
  return row.tree === SPECS_TREE;
}

export interface SpecRowsInput {
  specs: readonly Spec[];
  outlineOf: SpecOutlineReader;
  /** What each spec's open tab says of its text; a spec with no tab is read from its saved text. */
  live: ReadonlyMap<string, SpecLiveOutline>;
  driftedSpecUids: ReadonlySet<string>;
  dirtySpecUids: ReadonlySet<string> | undefined;
  isExpandedKey: (id: string) => boolean;
  lowerFilter: string;
  t: Translate;
}

/** The kinds a spec feeds, the same list for the same kinds: a row that holds it stays the row it was. */
const heldKinds = new Map<string, readonly SpecCreateKind[]>();
function sameKinds(kinds: readonly SpecCreateKind[]): readonly SpecCreateKind[] {
  const name = kinds.join(' ');
  const held = heldKinds.get(name);
  if (held !== undefined) return held;
  heldKinds.set(name, kinds);
  return kinds;
}

/** The rows under a spec's row, in display order — only the ones its expansion (or a live filter) shows. */
function outlineRows(rows: SpecsRow[], spec: Spec, lowerFilter: string, input: SpecRowsInput): void {
  const { t, isExpandedKey } = input;
  const specId = specNodeId(spec.uid);
  const under: UnderSpec = { specUid: spec.uid, specName: spec.name };
  const rootFile = specRootFile(spec);
  const liveSyntax = input.live.get(spec.uid)?.syntax ?? null;
  const acceptsInserts = rootFile !== null && specAcceptsInserts(spec.format, liveSyntax ?? specFileSyntax(rootFile));

  const walk = (node: SpecOutlineNode, depth: number, parentId: string, parentLabel: string, cut: boolean): void => {
    if (cut && !specPartMatches(node, lowerFilter)) return;
    // A part the filter names shows whole; a part kept for what it holds shows only that.
    const cutBelow = cut && (node.kind === 'group' || !node.label.toLowerCase().includes(lowerFilter));
    const children = cutBelow ? node.children.filter((child) => specPartMatches(child, lowerFilter)) : node.children;
    const id = specOutlineNodeId(spec.uid, node.key);
    const expandable = children.length > 0;
    const label =
      node.kind === 'group'
        ? (specOutlineGroupLabel(node.key, t) ?? node.label)
        : // An operation with no summary reads as the request it would generate: its method and path.
          node.method !== undefined && node.label === node.method
          ? parentLabel
          : node.label;
    rows.push({
      id,
      tree: SPECS_TREE,
      kind: 'leaf',
      label,
      depth,
      expandable,
      parentId,
      of: { type: 'part', ...under, node, insert: acceptsInserts ? node.insert : undefined },
    });
    if (!expandable || !isExpandedKey(id)) return;
    for (const child of children) walk(child, depth + 1, id, label, cutBelow);
  };

  const cut = lowerFilter !== '';
  for (const group of input.outlineOf(spec) ?? []) walk(group, 1, specId, '', cut);

  const files = cut ? spec.files.filter((file) => file.fileName.toLowerCase().includes(lowerFilter)) : spec.files;
  if (files.length === 0) return;
  const filesId = specOutlineNodeId(spec.uid, SPEC_FILES_GROUP_KEY);
  rows.push({
    id: filesId,
    tree: SPECS_TREE,
    kind: 'leaf',
    label: specOutlineGroupLabel(SPEC_FILES_GROUP_KEY, t) ?? '',
    depth: 1,
    expandable: true,
    parentId: specId,
    of: { type: 'files', ...under },
  });
  if (!isExpandedKey(filesId)) return;
  for (const file of files) {
    rows.push({
      id: specOutlineNodeId(spec.uid, specFileOutlineKey(file.uid)),
      tree: SPECS_TREE,
      kind: 'leaf',
      label: file.fileName,
      depth: 2,
      expandable: false,
      parentId: filesId,
      of: { type: 'file', ...under, file, isRoot: file.uid === rootFile?.uid },
    });
  }
}

export function specRows(input: SpecRowsInput): SpecsRow[] {
  const { lowerFilter } = input;
  const rows: SpecsRow[] = [];

  for (const spec of input.specs) {
    const nameMatches = !lowerFilter || spec.name.toLowerCase().includes(lowerFilter);
    if (!nameMatches && !specOutlineMatches(spec, input.outlineOf(spec), lowerFilter)) continue;

    const id = specNodeId(spec.uid);
    const expandable = spec.files.length > 0;
    const version = specSaidVersion(spec, input.live.get(spec.uid));
    const mark = specFormatMark(spec.format, version);
    rows.push({
      id,
      tree: SPECS_TREE,
      kind: 'leaf',
      label: spec.name,
      depth: 0,
      expandable,
      of: {
        type: 'spec',
        spec,
        word: mark.word,
        version: mark.version,
        formatLabel: specFormatLabel(spec.format, version),
        kinds: sameKinds(specRequestKinds(spec.format, () => input.outlineOf(spec))),
        drifted: input.driftedSpecUids.has(spec.uid),
        dirty: input.dirtySpecUids?.has(spec.uid) ?? false,
      },
    });

    if (!expandable || !input.isExpandedKey(id)) continue;
    outlineRows(rows, spec, nameMatches ? '' : lowerFilter, input);
  }
  return rows;
}
