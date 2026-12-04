/**
 * The presses on a workspace's trusted certificates, each through the
 * write client its control calls.
 */

import { applyTrustedRootAdd } from '@openheaders/ui/shared/sync/trusted-roots-write-client';
import type { ProofSlice } from './proof';

const A_ROOT_PEM = '-----BEGIN CERTIFICATE-----\nROOT\n-----END CERTIFICATE-----\n';

export const CERTIFICATE_PROOFS = {
  'trusted-certificate.add': async (page) => () =>
    applyTrustedRootAdd({ name: 'Team Root', certPem: A_ROOT_PEM }, page.writeOptions()),
} satisfies ProofSlice;
