/**
 * The presses of the Package Library, each through the write client its
 * control calls.
 */

import {
  applyScriptPackageCreate,
  applyScriptPackageDelete,
} from '@openheaders/ui/shared/sync/script-package-write-client';
import { landed, type ProofSlice } from './proof';

export const SCRIPT_PACKAGE_PROOFS = {
  'script-package.create': async (page) => () =>
    applyScriptPackageCreate(
      { scriptPackage: { name: 'sums', source: 'module.exports = {};\n' } },
      page.writeOptions(),
    ),
  'script-package.delete': async (page) => {
    const created = await applyScriptPackageCreate(
      { scriptPackage: { name: 'sums', source: 'module.exports = {};\n' } },
      page.writeOptions(),
    );
    const { scriptPackage } = landed(created);
    return () => applyScriptPackageDelete(scriptPackage.uid, page.writeOptions());
  },
} satisfies ProofSlice;
