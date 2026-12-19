/**
 * useActiveRules — the rules of the active workspace, as a system
 * surface (the popup, the side panel, the panel) reads them: asked of
 * the host, kept up by its broadcasts, asked again every few seconds.
 *
 * The host answers every ask with a copy, and its answers are not bound
 * to come back in the order they were asked. Three rules keep what
 * shows true and still:
 *   - a list is replaced only when what arrives differs from what is
 *     held, so an ask that finds nothing changed reaches no reader;
 *   - each kind of read is one load at a time with one more behind it
 *     (`latest-load`), so a run of broadcasts costs two reads and ends
 *     on what the host held last;
 *   - an answer that set out before a broadcast is the older word for
 *     what that broadcast carried, and does not replace it. The same
 *     holds for a workspace switch: until trees asked for after the
 *     switch are in, the trees held are those of the workspace left,
 *     and `treesLoaded` says so.
 */

import { hostBridge } from '@openheaders/core/bridge';
import type { Collection, CollectionTree, Rule, Template } from '@openheaders/core/types';
import { useCallback, useEffect, useRef, useState } from 'react';
import { deepEqual } from '../../shared/forms/per-field-merge';
import { createLatestLoad } from '../../shared/latest-load';
import { heldWhileEqual } from '../../shared/steady-inputs';
import type { RulesRead } from './rules-read';

/** How often the host is asked again; its connection can change with no broadcast heard. */
const ASK_AGAIN_MS = 5000;

export interface ActiveRules extends RulesRead {
  /** The active workspace's id, `null` until the host has answered. */
  activeWorkspaceId: string | null;
  /** The host has answered once, or failed to. */
  isStatusLoaded: boolean;
  /** Ask the host for everything again. */
  reload: () => void;
}

/**
 * `reads`: whether this surface reads its rules this way at all.
 * `noteConnected` is told the connection each answer of the host carries.
 */
export function useActiveRules(reads: boolean, noteConnected: (connected: boolean) => void): ActiveRules {
  const [rules, setRules] = useState<Rule[]>([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string | null>(null);
  const [isStatusLoaded, setIsStatusLoaded] = useState(false);
  const [localCollections, setLocalCollections] = useState<Collection[]>([]);
  const [localCollectionTrees, setLocalCollectionTrees] = useState<CollectionTree[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [templateCollections, setTemplateCollections] = useState<Collection[]>([]);
  const [templateCollectionTrees, setTemplateCollectionTrees] = useState<CollectionTree[]>([]);
  // How many workspace switches were heard, and the count the held rule trees were asked for under.
  const [switchesHeard, setSwitchesHeard] = useState(0);
  const [treesAsOfSwitch, setTreesAsOfSwitch] = useState(-1);
  const askAgain = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!reads) return;
    // Counted where a broadcast lands and read where an answer is taken.
    let rulesHeard = 0;
    let templatesHeard = 0;
    let switches = 0;

    const snapshot = createLatestLoad(
      () => {
        const asOf = { rules: rulesHeard, switches };
        return hostBridge.call('popupOpen').then(
          (resp) => ({ resp, asOf }),
          () => null,
        );
      },
      (answer) => {
        setIsStatusLoaded(true);
        if (answer === null) {
          noteConnected(false);
          return;
        }
        const { resp, asOf } = answer;
        noteConnected(resp.connected ?? false);
        if (asOf.switches !== switches) return;
        setActiveWorkspaceId(resp.activeWorkspaceId);
        if (asOf.rules === rulesHeard) setRules(heldWhileEqual(resp.rules ?? [], deepEqual));
      },
    );

    const collections = createLatestLoad(
      () => {
        const asOfSwitch = switches;
        return Promise.all([
          hostBridge.call('getLocalCollections').catch(() => null),
          hostBridge.call('getLocalCollectionTrees').catch(() => null),
        ]).then(([list, trees]) => ({ list, trees, asOfSwitch }));
      },
      ({ list, trees, asOfSwitch }) => {
        if (list) setLocalCollections(heldWhileEqual(list.collections ?? [], deepEqual));
        if (trees) {
          setLocalCollectionTrees(heldWhileEqual(trees.collectionTrees ?? [], deepEqual));
          setTreesAsOfSwitch(asOfSwitch);
        }
      },
    );

    const templateData = createLatestLoad(
      () => {
        const asOf = templatesHeard;
        return Promise.all([
          hostBridge.call('getTemplates').catch(() => null),
          hostBridge.call('getTemplateCollections').catch(() => null),
          hostBridge.call('getTemplateCollectionTrees').catch(() => null),
        ]).then(([list, collectionList, trees]) => ({ list, collectionList, trees, asOf }));
      },
      ({ list, collectionList, trees, asOf }) => {
        if (list && asOf === templatesHeard) setTemplates(heldWhileEqual(list.templates ?? [], deepEqual));
        if (collectionList) setTemplateCollections(heldWhileEqual(collectionList.collections ?? [], deepEqual));
        if (trees) setTemplateCollectionTrees(heldWhileEqual(trees.collectionTrees ?? [], deepEqual));
      },
    );

    const askEverything = (): void => {
      snapshot.request();
      collections.request();
      templateData.request();
    };
    askAgain.current = askEverything;
    askEverything();

    const unsubscribeRules = hostBridge.subscribe('rulesUpdated', (payload) => {
      if (Array.isArray(payload.rules)) {
        rulesHeard += 1;
        setRules(heldWhileEqual(payload.rules, deepEqual));
      }
      collections.request();
    });
    const unsubscribeTemplates = hostBridge.subscribe('templatesUpdated', (payload) => {
      if (Array.isArray(payload.templates)) {
        templatesHeard += 1;
        setTemplates(heldWhileEqual(payload.templates, deepEqual));
      }
      templateData.request();
    });
    // Rules, collections, templates and pause markers all change at a switch.
    const unsubscribeWorkspace = hostBridge.subscribe('workspaceChanged', (payload) => {
      switches += 1;
      setSwitchesHeard(switches);
      setActiveWorkspaceId(payload.activeWorkspaceId);
      askEverything();
    });
    const asking = setInterval(snapshot.request, ASK_AGAIN_MS);

    return () => {
      unsubscribeRules();
      unsubscribeTemplates();
      unsubscribeWorkspace();
      clearInterval(asking);
      snapshot.dispose();
      collections.dispose();
      templateData.dispose();
      askAgain.current = null;
    };
  }, [reads, noteConnected]);

  const reload = useCallback(() => askAgain.current?.(), []);

  return {
    rules,
    activeWorkspaceId,
    isStatusLoaded,
    localCollections,
    localCollectionTrees,
    templates,
    templateCollections,
    templateCollectionTrees,
    treesLoaded: treesAsOfSwitch === switchesHeard,
    reload,
  };
}
