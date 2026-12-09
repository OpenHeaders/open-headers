/**
 * useSpecRulesFile — the workspace's rules file as a page knows it.
 *
 * Subscribes to the per-workspace spec-rules sync mirror directly (the
 * `useTrustedRoots` shape — no context provider stack; the spec's tab
 * hands its editing-scope workspaceId down).
 *
 * Until the mirror has its first answer the file is not known: a
 * reader that checks a spec waits, so a text is never checked without
 * the workspace's rules and then again with them. Once known it is the
 * text, or `null` where the workspace has none.
 */

import { useEffect, useState } from 'react';
import { getSpecRulesSyncMirrorForWorkspace } from '../../../context/mirrors/spec-rules-sync-mirror';

export type SpecRulesFile = { known: false } | { known: true; text: string | null };

const NOT_KNOWN: SpecRulesFile = { known: false };
const NO_RULES_FILE: SpecRulesFile = { known: true, text: null };

export function useSpecRulesFile(workspaceId: string | null): SpecRulesFile {
  const [file, setFile] = useState<SpecRulesFile>(NOT_KNOWN);
  useEffect(() => {
    setFile(NOT_KNOWN);
    if (!workspaceId) return;
    const mirror = getSpecRulesSyncMirrorForWorkspace(workspaceId);
    let alive = true;
    const refresh = () => {
      if (!alive) return;
      const text = mirror.liveText();
      setFile((held) => {
        if (held.known && held.text === text) return held;
        return text === null ? NO_RULES_FILE : { known: true, text };
      });
    };
    void mirror.hydrated.then(refresh);
    const unsubscribe = mirror.subscribeMirror(refresh);
    return () => {
      alive = false;
      unsubscribe();
    };
  }, [workspaceId]);
  return file;
}
