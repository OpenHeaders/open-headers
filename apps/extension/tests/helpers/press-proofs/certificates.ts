/**
 * The presses on a workspace's trusted certificates, each through the
 * write client its control calls.
 */

import {
  applyTrustedRootAdd,
  applyTrustedRootRemove,
  applyTrustedRootsReplacement,
} from '@openheaders/ui/shared/sync/trusted-roots-write-client';
import { landed, type ProofSlice } from './proof';

const A_ROOT_PEM = '-----BEGIN CERTIFICATE-----\nROOT\n-----END CERTIFICATE-----\n';
const TEAM_ROOT = { name: 'Team Root', certPem: A_ROOT_PEM };

export const CERTIFICATE_PROOFS = {
  'trusted-certificate.add': async (page) => () => applyTrustedRootAdd(TEAM_ROOT, page.writeOptions()),
  'trusted-certificate.rename': async (page) => {
    const { root } = landed(await applyTrustedRootAdd(TEAM_ROOT, page.writeOptions()));
    return () => applyTrustedRootsReplacement([{ ...root, name: 'Team Root 2026' }], [root], page.writeOptions());
  },
  'trusted-certificate.remove': async (page) => {
    const { root } = landed(await applyTrustedRootAdd(TEAM_ROOT, page.writeOptions()));
    return () => applyTrustedRootRemove({ uid: root.uid }, page.writeOptions());
  },
} satisfies ProofSlice;
