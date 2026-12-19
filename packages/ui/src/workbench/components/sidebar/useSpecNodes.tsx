import { SPEC_ENTITY_TYPE } from '@openheaders/core/sync';
import type { Spec, SpecFile } from '@openheaders/core/types';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useSteadyActions } from '@openheaders/ui/shared/steady-inputs';
import { useMemo, useSyncExternalStore } from 'react';
import { postSpecEditorCommand } from '../specs/spec-editor-commands';
import { specFormatLabel, specFormatMark } from '../specs/spec-format-labels';
import { getSpecLiveOutlines, subscribeSpecLiveOutlines } from '../specs/spec-live-outline';
import { specRequestKinds } from '../specs/spec-request-kinds';
import { specSaidVersion } from '../specs/spec-said-version';
import type { RowOffers } from '../../offers/row-offers';
import { requestKindMeta } from '../../request-kind-menu';
import { composeBadge, specFormatTag } from './icons';
import { NO_ROWS } from './no-rows';
import { offeredRowWrites } from './offered-row';
import { buildSpecOutlineRows, specNodeId, specOutlineMatches } from './spec-outline-rows';
import type { TreeNode } from './types';
import type { SpecOutlineReader } from './useSpecOutlines';

/** What the list's rows are built from — see `RulesTreeData`. */
export interface SpecListData {
  /** What the person may do to a spec's row and to a row of its files. */
  offers: RowOffers['specs'];
  specs: readonly Spec[];
  /** Whether the Specs section is open: a folded section has no rows,
   *  and no spec's text is read for one. */
  sectionOpen: boolean;
  /** A spec's outline groups — asked for a spec whose rows show, and for
   *  one whose row's end is read off its text. */
  outlineOf: SpecOutlineReader;
  /** Specs with ≥1 drifted linked collection — drives the row badge
   *  (drift is derived at read time, never cached; Phase F). */
  driftedSpecUids: ReadonlySet<string>;
  filterText: string;
  isExpandedKey: (id: string) => boolean;
}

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

const QUIET = 'var(--ant-color-text-tertiary, #999)';

/**
 * A row a spec, led by its format's word and the version its text
 * declares and ended, in the quiet text of a row's own facts, by the
 * request kinds it feeds; under it the spec's outline
 * (`spec-outline-rows`).
 * Opening a spec's row opens its tab and toggles its outline — the idiom
 * of a mock and its routes. The filter keeps a spec by its name with
 * every row, or by a part's name with that part alone.
 */
export function useSpecNodes(data: SpecListData, actions: SpecListActions): TreeNode[] {
  const t = useT();
  const act = useSteadyActions(actions);
  const live = useSyncExternalStore(subscribeSpecLiveOutlines, getSpecLiveOutlines);
  const lowerFilter = data.filterText.toLowerCase();
  return useMemo((): TreeNode[] => {
    if (!data.sectionOpen) return NO_ROWS;
    const items: TreeNode[] = [];

    for (const spec of data.specs) {
      const nameMatches = !lowerFilter || spec.name.toLowerCase().includes(lowerFilter);
      if (!nameMatches && !specOutlineMatches(spec, data.outlineOf(spec), lowerFilter)) continue;

      const id = specNodeId(spec.uid);
      const expandable = spec.files.length > 0;
      const openSpec = () => act.onSelectSpec?.(spec.uid, spec.name);
      const kinds = specRequestKinds(spec.format, () => data.outlineOf(spec)).map(requestKindMeta);
      const version = specSaidVersion(spec, live.get(spec.uid));
      const mark = specFormatMark(spec.format, version);
      items.push({
        id,
        kind: 'leaf',
        label: spec.name,
        depth: 0,
        expandable,
        icon: specFormatTag(mark.word, mark.version, specFormatLabel(spec.format, version)),
        badge: composeBadge(
          data.driftedSpecUids.has(spec.uid)
            ? { label: t('workbench.sidebar.badge.specDrift'), color: 'var(--ant-color-warning, #faad14)' }
            : null,
          null,
          kinds.map((kind) => ({ label: kind.code, color: QUIET, title: t(kind.labelKey) })),
          t,
        ),
        canAddChild: false,
        onOpen: () => {
          if (expandable) act.toggleExpand(id);
          openSpec();
        },
        ...offeredRowWrites(data.offers.spec, {
          onRename: async (name: string) => {
            void act.renameSpec(spec.uid, name);
          },
          onDelete: () =>
            act.confirmDelete(spec.name, () => {
              void act.deleteSpec(spec.uid);
            }),
        }),
        awareness: { entityType: SPEC_ENTITY_TYPE, entityId: spec.uid },
      });

      if (!expandable || !data.isExpandedKey(id)) continue;
      items.push(
        ...buildSpecOutlineRows({
          spec,
          groups: data.outlineOf(spec),
          liveSyntax: live.get(spec.uid)?.syntax ?? null,
          lowerFilter: nameMatches ? '' : lowerFilter,
          isExpandedKey: data.isExpandedKey,
          toggleExpand: act.toggleExpand,
          t,
          onOpenSpec: openSpec,
          onReveal: (outlineKey) => {
            postSpecEditorCommand(spec.uid, { kind: 'reveal', outlineKey });
            openSpec();
          },
          onInsert: (target) => {
            postSpecEditorCommand(spec.uid, { kind: 'insert', target });
            openSpec();
          },
          fileOffers: data.offers.file,
          setRenamingId: act.setRenamingId,
          confirmDelete: act.confirmDelete,
          renameFile: (file, fileName) => {
            void act.renameSpecFile(spec.uid, file, fileName);
          },
          makeRootFile: (file) => {
            void act.makeSpecRootFile(spec.uid, file.uid);
          },
          deleteFile: (file) => {
            void act.deleteSpecFile(spec.uid, file.uid);
          },
        }),
      );
    }
    return items;
  }, [
    data.offers,
    data.specs,
    data.sectionOpen,
    data.outlineOf,
    live,
    data.driftedSpecUids,
    lowerFilter,
    data.isExpandedKey,
    act,
    t,
  ]);
}
