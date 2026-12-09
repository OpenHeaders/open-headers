/**
 * The presses of the Package Library, and of "Save to Package Library"
 * on a script's selection, each through the write client its control
 * calls.
 */

import {
  applyScriptPackageCreate,
  applyScriptPackageDelete,
  applyScriptPackageUpdate,
} from '@openheaders/ui/shared/sync/script-package-write-client';
import type { PageOverEngine } from '../page-over-engine';
import { landed, type ProofSlice } from './proof';

const SUMS = { name: 'sums', source: 'module.exports = {};\n' };

async function aPackage(page: PageOverEngine) {
  const created = await applyScriptPackageCreate({ scriptPackage: SUMS }, page.writeOptions());
  return landed(created).scriptPackage;
}

export const SCRIPT_PACKAGE_PROOFS = {
  'script-package.create': async (page) => () => applyScriptPackageCreate({ scriptPackage: SUMS }, page.writeOptions()),
  'script-package.append': async (page) => {
    const scriptPackage = await aPackage(page);
    return () =>
      applyScriptPackageUpdate(
        scriptPackage.uid,
        { source: `${scriptPackage.source}\nconst total = 1 + 2;` },
        page.writeOptions(),
      );
  },
  'script-package.delete': async (page) => {
    const scriptPackage = await aPackage(page);
    return () => applyScriptPackageDelete(scriptPackage.uid, page.writeOptions());
  },
} satisfies ProofSlice;
