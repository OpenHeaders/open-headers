/**
 * useSpecWrites — what the Specs section writes: a spec made, renamed
 * and deleted, a spec's files renamed, made root and deleted, and the
 * workspace's rules file removed. Each goes to the workspace the sidebar
 * shows and says so in a toast where it did not land.
 *
 * The functions are made at every render: the lists that carry them
 * reach the newest through their door.
 *
 * `mayWrite` holds the answers the view read of the person's standing:
 * each write is made only where its own is yes.
 */

import type { Spec, SpecFile } from '@openheaders/core/types';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useSpecRulesMutator } from '@openheaders/ui/shared/hooks/mutators/useSpecRulesMutator';
import {
  applySpecCreate,
  applySpecDelete,
  applySpecRemoveFile,
  applySpecSetFile,
  applySpecUpdate,
} from '@openheaders/ui/shared/sync/spec-write-client';
import { App } from 'antd';
import type { RowOffers } from '../../../offers/row-offers';
import { createStarterSpecSeed, type SpecStarter } from '../../specs/spec-scaffold';
import { specFileRenameRefusal } from '../../specs/spec-text-syntax';

export interface SpecWrites {
  createSpec: (name: string, starter: SpecStarter) => Promise<Spec | null>;
  renameSpec: (uid: string, name: string) => Promise<void>;
  deleteSpec: (uid: string) => Promise<void>;
  renameSpecFile: (specUid: string, file: SpecFile, fileName: string) => Promise<void>;
  makeSpecRootFile: (specUid: string, fileUid: string) => Promise<void>;
  deleteSpecFile: (specUid: string, fileUid: string) => Promise<void>;
  removeRulesFile: () => void;
}

/** The Specs section's row writes as the rows are offered them, and the create beside them. */
export type SpecWriteOffers = RowOffers['specs'] & { readonly create: boolean };

export function useSpecWrites(
  workspaceId: string | null,
  specs: readonly Spec[],
  mayWrite: SpecWriteOffers,
): SpecWrites {
  const { message } = App.useApp();
  const t = useT();
  const { remove: removeSpecRules } = useSpecRulesMutator({ workspaceId, surfaceId: 'workbench' });

  return {
    createSpec: async (name, starter) => {
      if (!workspaceId || !mayWrite.create) return null;
      const result = await applySpecCreate(
        { spec: createStarterSpecSeed(name, starter) },
        { workspaceId, surfaceId: 'workbench' },
      );
      return result.ok ? result.spec : null;
    },
    renameSpec: async (uid, name) => {
      if (!workspaceId || !mayWrite.spec.rename) return;
      const result = await applySpecUpdate(uid, { name }, { workspaceId, surfaceId: 'workbench' });
      if (!result.ok) void message.error(t('workbench.sidebar.toast.renameSpecFailed'));
    },
    deleteSpec: async (uid) => {
      if (!workspaceId || !mayWrite.spec.remove) return;
      const result = await applySpecDelete(uid, { workspaceId, surfaceId: 'workbench' });
      if (!result.ok) void message.error(t('workbench.sidebar.toast.deleteSpecFailed'));
    },
    // A rename rewrites the SAVED file row under its new name — an open
    // tab's unsaved text is not involved. A root file's name says what
    // its text is written in, so a name that says the other syntax is
    // refused with the reason.
    renameSpecFile: async (specUid, file, fileName) => {
      if (!workspaceId || !mayWrite.file.rename || file.fileName === fileName) return;
      const spec = specs.find((candidate) => candidate.uid === specUid);
      const refusedFor = spec === undefined ? null : specFileRenameRefusal(spec, file, fileName);
      if (refusedFor !== null) {
        void message.error(
          t(
            refusedFor === 'json'
              ? 'workbench.editors.spec.outline.renameHoldsJson'
              : 'workbench.editors.spec.outline.renameHoldsYaml',
          ),
        );
        return;
      }
      const result = await applySpecSetFile(specUid, { ...file, fileName }, { workspaceId, surfaceId: 'workbench' });
      if (!result.ok) void message.error(t('workbench.editors.spec.saveFailed'));
    },
    makeSpecRootFile: async (specUid, fileUid) => {
      if (!workspaceId || !mayWrite.file.makeRoot) return;
      const result = await applySpecUpdate(specUid, { rootFileUid: fileUid }, { workspaceId, surfaceId: 'workbench' });
      if (!result.ok) void message.error(t('workbench.editors.spec.saveFailed'));
    },
    deleteSpecFile: async (specUid, fileUid) => {
      if (!workspaceId || !mayWrite.file.remove) return;
      const result = await applySpecRemoveFile(specUid, fileUid, { workspaceId, surfaceId: 'workbench' });
      if (!result.ok) void message.error(t('workbench.editors.spec.saveFailed'));
    },
    removeRulesFile: () => {
      if (!mayWrite.rulesFile.remove) return;
      void removeSpecRules().then((result) => {
        if (!result.ok) void message.error(t('workbench.sidebar.toast.deleteRulesFileFailed'));
      });
    },
  };
}
