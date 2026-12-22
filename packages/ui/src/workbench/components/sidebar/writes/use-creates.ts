/**
 * The "create new top-level entity" handlers behind the sidebar's `+`
 * affordances (toolbar dropdowns, per-section header buttons,
 * empty-state Create links) — one hook an entity, so a view mounts the
 * ones its own sections offer.
 *
 * Each handler shares one shape: derive a unique default name against
 * the live pool, fire the create, then reveal the result (expand the
 * owning section and open its overview / select it).
 *
 * A handler is handed back only where the person is offered that
 * create: the `+`, the menu entry and the empty state's Create that
 * would call it are then absent together.
 */

import type { Collection, Environment, Mock, Spec } from '@openheaders/core/types';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { NEW_TEMPLATE_COLLECTION_NAME, uniqueName } from '@openheaders/ui/shared/naming';
import { App } from 'antd';
import type React from 'react';
import { KIND_STARTERS, type SpecStarter } from '../../specs/spec-scaffold';
import { specNodeId } from '../spec-outline-rows';

type SetSections = React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
type SetExpandedKeys = React.Dispatch<React.SetStateAction<Set<string>>>;

const names = (entities: readonly { name: string }[]): Set<string> => new Set(entities.map((entity) => entity.name));

export function useNewRuleCollection(p: {
  offered: boolean;
  localCollections: readonly Collection[];
  createLocalCollection: (name: string) => Promise<Collection | null>;
  setSectionsExpanded: SetSections;
  onOpenCollectionOverview?: (uid: string, name: string, autoRename?: boolean) => void;
}): (() => Promise<void>) | undefined {
  const t = useT();
  if (!p.offered) return undefined;
  return async () => {
    const col = await p.createLocalCollection(
      uniqueName(t('shared.defaults.newRulesCollection'), names(p.localCollections)),
    );
    if (col) {
      p.setSectionsExpanded((prev) => ({ ...prev, rules: true }));
      p.onOpenCollectionOverview?.(col.uid, col.name, true);
    }
  };
}

export function useNewTemplateCollection(p: {
  offered: boolean;
  templateCollections: readonly Collection[];
  createTemplateCollection: (name: string) => Promise<Collection | null>;
  setSectionsExpanded: SetSections;
  onOpenTemplateCollectionOverview?: (uid: string, name: string, autoRename?: boolean) => void;
}): (() => Promise<void>) | undefined {
  if (!p.offered) return undefined;
  return async () => {
    const col = await p.createTemplateCollection(
      uniqueName(NEW_TEMPLATE_COLLECTION_NAME, names(p.templateCollections)),
    );
    if (col) {
      p.setSectionsExpanded((prev) => ({ ...prev, templates: true }));
      p.onOpenTemplateCollectionOverview?.(col.uid, col.name, true);
    }
  };
}

export function useNewRequestCollection(p: {
  offered: boolean;
  requestCollections: readonly Collection[];
  createRequestCollection: (name: string) => Promise<Collection | null>;
  setSectionsExpanded: SetSections;
  setExpandedKeys: SetExpandedKeys;
  onOpenRequestCollectionOverview?: (uid: string, name: string, autoRename?: boolean) => void;
}): (() => Promise<void>) | undefined {
  const t = useT();
  const { message } = App.useApp();
  if (!p.offered) return undefined;
  return async () => {
    const col = await p.createRequestCollection(
      uniqueName(t('shared.defaults.newRequestsCollection'), names(p.requestCollections)),
    );
    if (col) {
      p.setSectionsExpanded((prev) => ({ ...prev, 'api-requests': true }));
      p.setExpandedKeys((prev) => {
        const next = new Set(prev);
        next.add(`req-col-${col.uid}`);
        return next;
      });
      p.onOpenRequestCollectionOverview?.(col.uid, col.name, true);
    } else {
      message.error(t('workbench.sidebar.toast.createRequestCollectionFailed'));
    }
  };
}

export function useNewEnvironment(p: {
  offered: boolean;
  environments: readonly Environment[];
  createEnvironment: (name: string) => Promise<Environment | null>;
  setSectionsExpanded: SetSections;
  onSelectEnvironment?: (uid: string, name: string, autoRename?: boolean) => void;
}): (() => Promise<void>) | undefined {
  const t = useT();
  const { message } = App.useApp();
  if (!p.offered) return undefined;
  return async () => {
    const env = await p.createEnvironment(uniqueName(t('shared.defaults.newEnvironment'), names(p.environments)));
    if (env) {
      p.setSectionsExpanded((prev) => ({ ...prev, environments: true }));
      p.onSelectEnvironment?.(env.uid, env.name, true);
    } else {
      message.error(t('workbench.sidebar.toast.createEnvironmentFailed'));
    }
  };
}

export function useNewSpec(p: {
  offered: boolean;
  specs: readonly Spec[];
  createSpec: (name: string, starter: SpecStarter) => Promise<Spec | null>;
  setSectionsExpanded: SetSections;
  setExpandedKeys: SetExpandedKeys;
  onSelectSpec?: (uid: string, name: string, autoRename?: boolean) => void;
}): ((starter?: SpecStarter) => Promise<void>) | undefined {
  const t = useT();
  const { message } = App.useApp();
  if (!p.offered) return undefined;
  return async (starter: SpecStarter = KIND_STARTERS.http) => {
    const spec = await p.createSpec(uniqueName(t('shared.defaults.newSpec'), names(p.specs)), starter);
    if (spec) {
      p.setSectionsExpanded((prev) => ({ ...prev, specs: true }));
      // A new spec shows its outline: the scaffold is the first thing to read.
      p.setExpandedKeys((prev) => new Set(prev).add(specNodeId(spec.uid)));
      p.onSelectSpec?.(spec.uid, spec.name, true);
    } else {
      message.error(t('workbench.sidebar.toast.createSpecFailed'));
    }
  };
}

export function useNewMock(p: {
  offered: boolean;
  mocks: readonly Mock[];
  createMock: (name: string) => Promise<Mock | null>;
  setSectionsExpanded: SetSections;
  onSelectMock?: (uid: string, name: string, autoRename?: boolean) => void;
}): (() => Promise<void>) | undefined {
  const t = useT();
  const { message } = App.useApp();
  if (!p.offered) return undefined;
  return async () => {
    const mock = await p.createMock(uniqueName(t('shared.defaults.newMock'), names(p.mocks)));
    if (mock) {
      p.setSectionsExpanded((prev) => ({ ...prev, mocks: true }));
      p.onSelectMock?.(mock.uid, mock.name, true);
    } else {
      message.error(t('workbench.sidebar.toast.createMockFailed'));
    }
  };
}
