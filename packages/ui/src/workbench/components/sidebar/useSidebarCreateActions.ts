/**
 * useSidebarCreateActions — the "create new top-level entity" handlers
 * behind the sidebar's `+` affordances (toolbar dropdowns, per-section
 * header buttons, empty-state Create links).
 *
 * Each handler shares one shape: derive a unique default name against
 * the live pool, fire the create RPC, then reveal the result (expand
 * the owning section and open its overview / select it). The template
 * variant is exposed once here so the TEMPLATES section header and its
 * empty-state stop re-inlining the same body.
 *
 * A handler is handed back only where the person is offered that
 * create: the `+`, the menu entry and the empty state's Create that
 * would call it are then absent together.
 */

import type { Collection, Environment, Mock, Spec } from '@openheaders/core/types';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { NEW_TEMPLATE_COLLECTION_NAME, uniqueName } from '@openheaders/ui/shared/naming';
import type { App } from 'antd';
import type React from 'react';
import { useCallback } from 'react';
import type { CreateOffers } from '../../offers/create-offers';
import { KIND_STARTERS, type SpecStarter } from '../specs/spec-scaffold';
import { specNodeId } from './spec-outline-rows';

/** Antd `message` API handed down from the sidebar's `App.useApp()` context. */
type SidebarMessageApi = ReturnType<typeof App.useApp>['message'];

export interface UseSidebarCreateActionsParams {
  offers: CreateOffers;
  localCollections: Collection[];
  requestCollections: Collection[];
  templateCollections: Collection[];
  environments: Environment[];
  specs: Spec[];
  mocks: Mock[];
  createLocalCollection: (name: string) => Promise<Collection | null>;
  createRequestCollectionRpc: (name: string) => Promise<Collection | null>;
  createTemplateCollection: (name: string) => Promise<Collection | null>;
  createEnvironment: (name: string) => Promise<Environment | null>;
  createSpec: (name: string, starter: SpecStarter) => Promise<Spec | null>;
  createMock: (name: string) => Promise<Mock | null>;
  setSectionsExpanded: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
  setExpandedKeys: React.Dispatch<React.SetStateAction<Set<string>>>;
  onOpenCollectionOverview?: (uid: string, name: string, autoRename?: boolean) => void;
  onOpenTemplateCollectionOverview?: (uid: string, name: string, autoRename?: boolean) => void;
  onSelectEnvironment?: (uid: string, name: string, autoRename?: boolean) => void;
  onSelectSpec?: (uid: string, name: string, autoRename?: boolean) => void;
  onSelectMock?: (uid: string, name: string, autoRename?: boolean) => void;
  message: SidebarMessageApi;
}

export interface SidebarCreateActions {
  createNewCollection?: () => Promise<void>;
  createNewRequestCollection?: () => Promise<void>;
  createNewTemplateCollection?: () => Promise<void>;
  createNewEnvironment?: () => Promise<void>;
  createNewSpec?: (starter?: SpecStarter) => Promise<void>;
  createNewMock?: () => Promise<void>;
}

export function useSidebarCreateActions({
  offers,
  localCollections,
  requestCollections,
  templateCollections,
  environments,
  specs,
  mocks,
  createLocalCollection,
  createRequestCollectionRpc,
  createTemplateCollection,
  createEnvironment,
  createSpec,
  createMock,
  setSectionsExpanded,
  setExpandedKeys,
  onOpenCollectionOverview,
  onOpenTemplateCollectionOverview,
  onSelectEnvironment,
  onSelectSpec,
  onSelectMock,
  message,
}: UseSidebarCreateActionsParams): SidebarCreateActions {
  const t = useT();
  const createNewCollection = useCallback(async () => {
    const name = uniqueName(t('shared.defaults.newRulesCollection'), new Set(localCollections.map((c) => c.name)));
    const col = await createLocalCollection(name);
    if (col) {
      setSectionsExpanded((prev) => ({ ...prev, rules: true }));
      onOpenCollectionOverview?.(col.uid, col.name, true);
    }
  }, [createLocalCollection, localCollections, onOpenCollectionOverview, t, setSectionsExpanded]);

  const createNewRequestCollection = useCallback(async () => {
    const name = uniqueName(t('shared.defaults.newRequestsCollection'), new Set(requestCollections.map((c) => c.name)));
    const col = await createRequestCollectionRpc(name);
    if (col) {
      setSectionsExpanded((prev) => ({ ...prev, 'api-requests': true }));
      setExpandedKeys((prev) => {
        const next = new Set(prev);
        next.add(`req-col-${col.uid}`);
        return next;
      });
    } else {
      message.error(t('workbench.sidebar.toast.createRequestCollectionFailed'));
    }
  }, [createRequestCollectionRpc, requestCollections, message, t, setExpandedKeys, setSectionsExpanded]);

  const createNewTemplateCollection = useCallback(async () => {
    const name = uniqueName(NEW_TEMPLATE_COLLECTION_NAME, new Set(templateCollections.map((c) => c.name)));
    const col = await createTemplateCollection(name);
    if (col) {
      setSectionsExpanded((prev) => ({ ...prev, templates: true }));
      onOpenTemplateCollectionOverview?.(col.uid, col.name, true);
    }
  }, [createTemplateCollection, templateCollections, onOpenTemplateCollectionOverview, setSectionsExpanded]);

  const createNewEnvironment = useCallback(async () => {
    const name = uniqueName(t('shared.defaults.newEnvironment'), new Set(environments.map((e) => e.name)));
    const env = await createEnvironment(name);
    if (env) {
      setSectionsExpanded((prev) => ({ ...prev, environments: true }));
      onSelectEnvironment?.(env.uid, env.name, true);
    } else {
      message.error(t('workbench.sidebar.toast.createEnvironmentFailed'));
    }
  }, [createEnvironment, environments, onSelectEnvironment, message, t, setSectionsExpanded]);

  const createNewSpec = useCallback(
    async (starter: SpecStarter = KIND_STARTERS.http) => {
      const name = uniqueName(t('shared.defaults.newSpec'), new Set(specs.map((s) => s.name)));
      const spec = await createSpec(name, starter);
      if (spec) {
        setSectionsExpanded((prev) => ({ ...prev, specs: true }));
        // A new spec shows its outline: the scaffold is the first thing to read.
        setExpandedKeys((prev) => new Set(prev).add(specNodeId(spec.uid)));
        onSelectSpec?.(spec.uid, spec.name, true);
      } else {
        message.error(t('workbench.sidebar.toast.createSpecFailed'));
      }
    },
    [createSpec, specs, onSelectSpec, message, t, setSectionsExpanded, setExpandedKeys],
  );

  const createNewMock = useCallback(async () => {
    const name = uniqueName(t('shared.defaults.newMock'), new Set(mocks.map((m) => m.name)));
    const mock = await createMock(name);
    if (mock) {
      setSectionsExpanded((prev) => ({ ...prev, mocks: true }));
      onSelectMock?.(mock.uid, mock.name, true);
    } else {
      message.error(t('workbench.sidebar.toast.createMockFailed'));
    }
  }, [createMock, mocks, onSelectMock, message, t, setSectionsExpanded]);

  return {
    ...(offers.ruleCollection ? { createNewCollection } : {}),
    ...(offers.requestCollection ? { createNewRequestCollection } : {}),
    ...(offers.templateCollection ? { createNewTemplateCollection } : {}),
    ...(offers.environment ? { createNewEnvironment } : {}),
    ...(offers.spec ? { createNewSpec } : {}),
    ...(offers.mock ? { createNewMock } : {}),
  };
}
