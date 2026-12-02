import type { Spec, SpecFormat } from '@openheaders/core/types';
import { useMemo, useRef, useSyncExternalStore } from 'react';
import { getSpecLiveOutlines, subscribeSpecLiveOutlines } from '../specs/spec-live-outline';
import type { SpecOutlineNode } from '../specs/spec-outline';
import { specRootFile } from '../specs/spec-root-file';
import { buildSpecOutlineGroups } from '../specs/spec-validation';

interface SavedOutline {
  content: string;
  format: SpecFormat;
  groups: SpecOutlineNode[] | null;
}

/** A spec's outline groups for the sidebar; null while its text does not parse. */
export type SpecOutlineReader = (spec: Spec) => SpecOutlineNode[] | null;

/**
 * Where the sidebar reads a spec's outline: from the spec's open tab
 * while it has one — the text as it stands after the typing pause — and
 * from the saved text otherwise.
 *
 * The saved text parses only when a reader asks for that spec, and once
 * per text: a collapsed spec costs nothing, and a row opening or a
 * filter being typed never parses a document twice. The reader's
 * identity changes when a spec or an open tab's outline does, so what
 * is built from it rebuilds.
 */
export function useSpecOutlines(specs: readonly Spec[]): SpecOutlineReader {
  const live = useSyncExternalStore(subscribeSpecLiveOutlines, getSpecLiveOutlines);
  const savedRef = useRef(new Map<string, SavedOutline>());
  return useMemo((): SpecOutlineReader => {
    const saved = savedRef.current;
    const uids = new Set(specs.map((spec) => spec.uid));
    for (const uid of saved.keys()) {
      if (!uids.has(uid)) saved.delete(uid);
    }
    return (spec) => {
      const open = live.get(spec.uid);
      if (open !== undefined) return open.groups;
      const root = specRootFile(spec);
      if (root === null) return null;
      const held = saved.get(spec.uid);
      if (held !== undefined && held.content === root.content && held.format === spec.format) return held.groups;
      const groups = buildSpecOutlineGroups(root.content, spec.format);
      saved.set(spec.uid, { content: root.content, format: spec.format, groups });
      return groups;
    };
  }, [specs, live]);
}
